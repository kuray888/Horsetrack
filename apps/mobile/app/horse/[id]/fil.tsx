import { useEffect, useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { router, useLocalSearchParams } from "expo-router";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { Screen } from "@/components/Screen";
import { FadeInView } from "@/components/FadeInView";
import { useThemeColors } from "@/theme/ThemeProvider";
import { useHorses } from "@/horses/store";
import { useSessions } from "@/sessions/store";
import { useAgenda, ACTIVITY_META } from "@/agenda/store";
import { formatDate } from "@/lib/dateFormat";
import { authorLabel, relativeTime, type Comment } from "@/community/model";
import { fetchHorseFeed, isHorseShared, myUserId } from "@/community/api";
import { t } from "@/i18n";
import { ListSkeleton } from "@/components/Skeleton";
import { SubScreenHeader } from "@/components/SubScreenHeader";
import { hapticTap } from "@/lib/haptics";

const CARD = "rounded-card bg-surface p-4 shadow-card";

/**
 * Fil d'un cheval : les derniers échanges sur ses séances et ses souvenirs,
 * entre le propriétaire et les personnes avec qui il est partagé. Toucher
 * un échange ouvre son fil complet.
 */
export default function HorseFeedScreen() {
  const colors = useThemeColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { horses } = useHorses();
  const { sessions } = useSessions();
  const { journal } = useAgenda();
  const horse = horses.find((h) => h.id === id) ?? null;
  const [feed, setFeed] = useState<Comment[] | null>(null);
  const [failed, setFailed] = useState(false);
  // « Réessayer » après un échec : relance le chargement ci-dessous.
  const [attempt, setAttempt] = useState(0);
  const [me, setMe] = useState<string | null>(null);
  const [shared, setShared] = useState<boolean | null>(null);

  useEffect(() => {
    if (!horse) return;
    let cancelled = false;
    Promise.all([fetchHorseFeed(horse.id), myUserId(), isHorseShared(horse.id, horse.sharedRole)]).then(([f, user, isShared]) => {
      if (cancelled) return;
      setFeed(f);
      setFailed(!f);
      setMe(user);
      setShared(isShared);
    })
      // Lecture impossible : l'écran « Réessayer » au lieu d'un chargement
      // sans fin.
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [horse, attempt]);

  if (!horse) {
    return (
      <Screen>
        <SubScreenHeader title={t("Fil")} />
        <Text className="text-subhead text-muted">{t("Ce cheval est introuvable.")}</Text>
      </Screen>
    );
  }

  const targetLabel = (c: Comment) => {
    if (c.targetType === "session") {
      const s = sessions.find((x) => x.id === c.targetId);
      return s ? `${s.customActivityLabel || ACTIVITY_META[s.activityType].label} · ${formatDate(s.date)}` : t("Séance");
    }
    const j = journal.find((x) => x.id === c.targetId);
    return j ? `${t("Souvenir")} · ${formatDate(j.date)}` : t("Souvenir");
  };

  return (
    <Screen>
      <FadeInView>
        <SubScreenHeader
          title={t("Fil de {name}", { name: horse.name })}
          subtitle={t("Commentaires et réactions sur ses séances et ses souvenirs, entre toi et les personnes qui le suivent.")}
        />
      </FadeInView>

      {shared === false ? (
        <View className={`${CARD} gap-2`}>
          <Text className="text-subhead text-text">
            {t("Personne d'autre ne suit ce cheval pour l'instant. Partage-le avec ta demi-pension ou ton coach pour échanger ici.")}
          </Text>
          {!horse.sharedRole ? (
            <TouchableOpacity accessibilityRole="button" onPress={() => router.push(`/share-horse-modal?horseId=${horse.id}`)}>
              <Text className="text-subhead font-semibold text-link">{t("Partager l'accès")}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      {feed === null && !failed ? (
        <ListSkeleton />
      ) : failed ? (
        <View className="gap-2">
          <Text className="text-subhead text-muted">{t("Le fil n'a pas pu être chargé. Vérifie ta connexion.")}</Text>
          <TouchableOpacity
            onPress={() => {
              hapticTap();
              setFailed(false);
              setAttempt((n) => n + 1);
            }}
            accessibilityRole="button"
            className="min-h-[44px] self-start justify-center"
          >
            <Text className="text-subhead font-semibold text-link">{t("Réessayer")}</Text>
          </TouchableOpacity>
        </View>
      ) : feed!.length === 0 ? (
        <Text className="text-subhead text-muted">{t("Pas encore d'échange. Ouvre une séance ou un souvenir et touche « Commentaires ».")}</Text>
      ) : (
        feed!.map((c) => (
          <TouchableOpacity
            key={c.id}
            accessibilityRole="button"
            onPress={() =>
              router.push({ pathname: "/comments", params: { horseId: horse.id, targetType: c.targetType, targetId: c.targetId } })
            }
            activeOpacity={0.85}
            className={`${CARD} gap-1`}
          >
            <View className="flex-row items-center gap-2">
              <MaterialCommunityIcons name={c.targetType === "session" ? "horse-variant" : "notebook-outline"} size={14} color={colors.textMuted} />
              <Text className="flex-1 text-footnote text-muted" numberOfLines={1}>
                {targetLabel(c)}
              </Text>
              <Text className="text-footnote text-muted">{relativeTime(c.createdAt)}</Text>
            </View>
            <Text className="text-subhead leading-5 text-text" numberOfLines={3}>
              <Text className="font-semibold text-primary">{authorLabel(c, me)} · </Text>
              {c.body}
            </Text>
          </TouchableOpacity>
        ))
      )}
    </Screen>
  );
}
