import { useEffect } from "react";
import { View, TouchableOpacity } from "react-native";
import { Text } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { PrimaryButton } from "@/components/onboarding";
import { FadeInView } from "@/components/FadeInView";
import { track } from "@/lib/analytics";
import { StoreRatingLine } from "@/components/StoreRatingLine";
import { useOnboarding } from "@/onboarding/store";
import { hasResumableDraft } from "@/onboarding/draftPersistence";
import { useAdvanceGuard } from "@/onboarding/useAdvanceGuard";
import { CoachMascot } from "@/components/CoachMascot";
import { t } from "@/i18n";

/**
 * Deux parcours dès l'accueil :
 * - « J'ai un cheval » : le cheval d'abord (valeur visible en 1 minute, cf.
 *   summary.tsx), le compte à la fin pour garder ce qui vient d'être créé ;
 * - « On m'a invité·e » : demi-pension, coach, groom — le compte d'abord,
 *   pour accepter le partage sans inventer de cheval (cf. pending-invites).
 * Un brouillon sauvegardé (app fermée pendant la confirmation de l'e-mail,
 * par exemple) se reprend d'un toucher : à la première action si elle n'est
 * pas encore choisie, sinon directement à la récompense.
 */
export default function Welcome() {
  const { horses, firstAction, hydrated, setFlow, reset } = useOnboarding();
  const resumable = hydrated && hasResumableDraft({ horses });
  const guard = useAdvanceGuard();
  const resumeName = horses.find((h) => h.isPrimary)?.name.trim() || horses.find((h) => h.name.trim())?.name.trim();

  useEffect(() => {
    track("onboarding_step_viewed", { step: "welcome" });
  }, []);

  function chooseOwner() {
    if (!guard.tryAdvance()) return;
    track("onboarding_path_chosen", { path: "owner" });
    setFlow("owner");
    router.push("/(onboarding)/discipline");
  }

  function restart() {
    if (guard.advanced) return;
    reset();
    chooseOwner();
  }

  function chooseInvited() {
    if (!guard.tryAdvance()) return;
    track("onboarding_path_chosen", { path: "invited" });
    setFlow("invited");
    router.push("/(onboarding)/account");
  }

  function resume() {
    if (!guard.tryAdvance()) return;
    track("onboarding_path_chosen", { path: "resume" });
    setFlow("owner");
    // Première action déjà choisie : directement la récompense. Sinon on la
    // propose (elle se passe d'un « Plus tard ») plutôt que de la sauter.
    router.push(firstAction ? "/(onboarding)/result" : "/(onboarding)/first-action");
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <View className="flex-1 justify-center px-6">
        {/* La mascotte du coach dit bonjour (1.4.0, à la place du logo). */}
        <FadeInView>
          <View className="flex-row items-end gap-3">
            <CoachMascot size={96} mood="happy" talkKey="hello" />
            <View className="mb-6 flex-1 rounded-field bg-surface px-4 py-3">
              <Text className="text-subhead text-text">{t("Bonjour, je suis Gin ! Je prépare les séances de ton cheval, semaine après semaine, et je veille sur ses soins.")}</Text>
            </View>
          </View>
        </FadeInView>
        <FadeInView delay={100}>
          {/* Charte Indigo Lin : « ton cheval » en italique terracotta. La promesse
              est le programme (décision du 2026-12-11) : ne plus monter à l'aveugle. */}
          <Text className="mt-6 text-4xl font-display leading-tight tracking-tight text-text" accessibilityRole="header">
            {t("Toi et ")}
            <Text className="font-display-italic text-accent">{t("ton cheval")}</Text>
            {t(", avec un vrai plan.")}
          </Text>
        </FadeInView>
        <FadeInView delay={200}>
          <Text className="mt-4 text-body text-muted">
            {t("Gin prépare ses séances et son programme selon tes jours, ton niveau et sa forme. Ses soins, ses rappels et son carnet au même endroit.")}
          </Text>
        </FadeInView>
      </View>

      <FadeInView delay={300}>
        <View className="gap-3 px-6 pb-2">
          {resumable && resumeName ? (
            <PrimaryButton testID="welcome-resume" label={t("Reprendre avec {name}", { name: resumeName })} onPress={resume} />
          ) : (
            <PrimaryButton testID="welcome-start" label={t("J'ai un cheval")} onPress={chooseOwner} />
          )}
          {resumable ? (
            <TouchableOpacity testID="welcome-restart" accessibilityRole="button" onPress={restart} hitSlop={8} className="py-2">
              <Text className="text-center text-subhead font-semibold text-link">{t("Recommencer avec un autre cheval")}</Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity
            testID="welcome-invited"
            accessibilityRole="button"
            onPress={chooseInvited}
            className="items-center rounded-full border border-border p-4"
          >
            <Text className="text-body font-semibold text-text">{t("On m'a invité·e sur un cheval")}</Text>
            <Text className="text-footnote text-muted">{t("Demi-pension, coach, groom")}</Text>
          </TouchableOpacity>
          {/* Note réelle de l'App Store (cf. lib/storeRating.ts) : rien tant
              qu'elle n'est pas connue, ou si elle passe sous 4,5. */}
          <StoreRatingLine center />
          <Text className="text-center text-footnote text-muted">
            {t("Gratuit · prêt en 1 minute · Premium en option")}
          </Text>
          {/* Cavalier qui revient (nouveau téléphone, réinstallation) : droit
              à la connexion, sans passer par le formulaire de création. */}
          <TouchableOpacity
            testID="welcome-login"
            accessibilityRole="button"
            onPress={() => {
              if (guard.tryAdvance()) router.push("/(auth)/login");
            }}
            hitSlop={8}
            className="py-2"
          >
            <Text className="text-center text-subhead font-semibold text-link">{t("Déjà un compte ? Se connecter")}</Text>
          </TouchableOpacity>
        </View>
      </FadeInView>
    </SafeAreaView>
  );
}
