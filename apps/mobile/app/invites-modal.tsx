import { useEffect, useState } from "react";
import { Alert, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useHorses } from "@/horses/store";
import { useSessions } from "@/sessions/store";
import { useAgenda } from "@/agenda/store";
import { useWeight } from "@/horses/weightStore";
import { pullAndMergeHorseData } from "@/lib/cloudRefresh";
import { acceptInvite, pullPendingInvites, pullSharedHorses, ROLE_LABEL_SHORT, type PendingInvite } from "@/lib/sharing";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";
import { hapticTap } from "@/lib/haptics";

const CARD = "rounded-card bg-surface p-5 shadow-card";

/** Affiché juste après connexion/inscription s'il existe au moins une
 * invitation en attente pour l'email du compte (cf. (auth)/login.tsx,
 * (onboarding)/paywall.tsx, lib/sharing.ts). */
export default function InvitesModal() {
  const { horses, hydrateFromCloud } = useHorses();
  const { mergeFromCloud: mergeSessions } = useSessions();
  const { mergeFromCloud: mergeAgenda } = useAgenda();
  const { mergeFromCloud: mergeWeight } = useWeight();
  const [invites, setInvites] = useState<PendingInvite[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);

  useEffect(() => {
    pullPendingInvites()
      .then((list) => {
        setInvites(list);
        setLoaded(true);
      })
      .catch((e) => {
        console.warn("[invites] pullPendingInvites échoué", e);
        setLoaded(true);
      });
  }, []);

  async function handleAccept(invite: PendingInvite) {
    setAcceptingId(invite.id);
    try {
      const ok = await acceptInvite(invite.id);
      if (!ok) {
        Alert.alert(t("Erreur"), t("Impossible d'accepter l'invitation pour l'instant. Réessaie plus tard."));
        return;
      }
      track("invite_accepted", { source: "modal", role: invite.role, owned_count: horses.filter((h) => !h.sharedRole).length });
      // Fusionne le cheval nouvellement accepté (et tout autre déjà
      // partagé) avec l'écurie possédée actuelle, sans attendre la
      // prochaine connexion pour le voir apparaître.
      const shared = (await pullSharedHorses().catch(() => null)) ?? [];
      const ownedOnly = horses.filter((h) => !h.sharedRole);
      hydrateFromCloud([...ownedOnly, ...shared]);
      // pullSharedHorses() ne ramène que le profil du cheval (traits/
      // blessures) — sans ces 4 pulls, le journal/planning/entraînement/poids
      // du cheval fraîchement partagé restaient invisibles jusqu'à la
      // PROCHAINE connexion sur un nouvel appareil (cf. (auth)/login.tsx, qui
      // ne les rapatrie que si ce device ne connaît pas encore ce compte) —
      // sur le même appareil/compte déjà connu, ils n'étaient jamais tirés du
      // tout (cf. audit du 2026-09-14).
      // Chaque pull est isolé par son propre .catch (comme pullSharedHorses
      // ci-dessus) : pullJournalEntries en particulier peut rejeter (pas
      // juste renvoyer null) si createSignedUrl échoue au niveau réseau —
      // sans cet isolement, un aléa réseau sur UN SEUL de ces 4 pulls faisait
      // remonter une fausse erreur "invitation impossible à accepter" alors
      // qu'elle avait déjà réussi, ou faisait disparaître l'invite en silence
      // côté onboarding (cf. audit du 2026-09-14).
      await pullAndMergeHorseData({ mergeAgenda, mergeSessions, mergeWeight });
      setInvites((list) => list.filter((i) => i.id !== invite.id));
    } catch {
      Alert.alert(t("Erreur"), t("Impossible d'accepter l'invitation pour l'instant. Réessaie plus tard."));
    } finally {
      setAcceptingId(null);
    }
  }

  function handleLater(inviteId: string) {
    // Ne supprime rien côté serveur : l'invitation reste PENDING et
    // resurgira à la prochaine connexion (cf. pullPendingInvites).
    setInvites((list) => list.filter((i) => i.id !== inviteId));
  }

  useEffect(() => {
    if (loaded && invites.length === 0) router.back();
  }, [loaded, invites.length]);

  if (!loaded || invites.length === 0) return null;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <View className="flex-1 gap-5 px-5 pt-6">
        <Text className="text-title2 font-display tracking-tight text-text">
          {invites.length > 1 ? t("Invitations en attente") : t("Invitation en attente")}
        </Text>
        {invites.map((invite) => (
          <View key={invite.id} className={`${CARD} gap-3`}>
            <Text className="text-body text-text">
              {t("Tu es invité·e à accéder à la fiche de ")}<Text className="font-bold">{invite.horseName}</Text> {t(" (planning, santé, journal, budget) en tant que ")}<Text className="font-bold">{ROLE_LABEL_SHORT[invite.role]}</Text>.
            </Text>
            <View className="flex-row gap-2">
              <TouchableOpacity accessibilityRole="button"
                onPress={() => { hapticTap(); handleLater(invite.id); }}
                className="flex-1 items-center rounded-card border border-border p-3"
              >
                <Text className="text-subhead font-semibold text-muted">{t("Plus tard")}</Text>
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button"
                onPress={() => { hapticTap(); handleAccept(invite); }}
                disabled={acceptingId === invite.id}
                activeOpacity={0.85}
                className="flex-1 items-center rounded-card bg-primary p-3"
              >
                <Text className="text-subhead font-bold text-on-primary">
                  {acceptingId === invite.id ? "…" : t("Accepter")}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </View>
    </SafeAreaView>
  );
}
