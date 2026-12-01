import { useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { hapticTap } from "@/lib/haptics";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { FadeInView } from "@/components/FadeInView";
import { useThemeColors } from "@/theme/ThemeProvider";
import { retryPendingWrites } from "@/lib/cloudSync";
import { t } from "@/i18n";
import { clearWriteConflicts } from "@/lib/writeConflicts";

/**
 * État de la sauvegarde, en tête de l'Accueil : rien de ce qui suit ne doit
 * passer devant un risque de perte de données.
 */
export function SyncStatusBanners({
  saveFailed,
  pendingSync,
  rejectedSync,
  conflictSync,
  onRetryRejected,
}: {
  saveFailed: boolean;
  pendingSync: number;
  rejectedSync: number;
  conflictSync: number;
  onRetryRejected: () => void;
}) {
  const colors = useThemeColors();
  return (
    <>
      {/* Sauvegarde locale en échec (disque plein, fichier inaccessible) —
          au-dessus de tout le reste : tant que ça dure, rien de ce qui est
          saisi ne survivra à la fermeture de l'app. L'alerte de
          lib/localStore.ts ne passe qu'une fois par session ; cette bannière,
          elle, reste tant que le problème dure. */}
      {saveFailed ? (
        <FadeInView delay={50}>
          <View className="flex-row items-center gap-3 rounded-card bg-danger/15 p-4">
            <MaterialCommunityIcons name="content-save-off-outline" size={20} color={colors.danger} />
            <Text className="flex-1 text-subhead text-text">
              {t("Tes dernières modifications n'ont pas pu être enregistrées sur cet appareil. Vérifie l'espace de stockage disponible.")}
            </Text>
          </View>
        </FadeInView>
      ) : null}

      {/* Sauvegarde cloud en retard — dit ce qui n'est PAS encore parti,
          plutôt que de laisser croire que tout est à l'abri. Les données sont
          bien enregistrées sur l'appareil : c'est une information, pas une
          alerte, d'où le ton et la couleur plus calmes que la bannière
          ci-dessus. La reprise est automatique (démarrage, retour au premier
          plan) ; le bouton permet juste de ne pas attendre. */}
      {pendingSync > 0 ? (
        <FadeInView delay={55}>
          <View className="flex-row items-center gap-3 rounded-card bg-warning/15 p-4">
            <MaterialCommunityIcons name="cloud-sync-outline" size={20} color={colors.warning} />
            <Text className="flex-1 text-subhead text-text">
              {pendingSync === 1
                ? t("1 modification enregistrée sur cet appareil attend la sauvegarde en ligne.")
                : t("{pendingSync} modifications enregistrées sur cet appareil attendent la sauvegarde en ligne.", { pendingSync: pendingSync })}
            </Text>
            <RetryButton tone="warning" onRetry={() => retryPendingWrites()} />
          </View>
        </FadeInView>
      ) : null}

      {/* Écritures REFUSÉES par le serveur (pas un problème de réseau) : dit
          que ces saisies ne sont pas sauvegardées en ligne, au lieu de laisser
          croire le contraire (cf. lib/rejectedWrites.ts). Renvoyées à chaque
          relecture ; le bouton relance la relecture sans attendre. */}
      {rejectedSync > 0 ? (
        <FadeInView delay={56}>
          <View className="flex-row items-center gap-3 rounded-card bg-danger/15 p-4">
            <MaterialCommunityIcons name="cloud-alert-outline" size={20} color={colors.danger} />
            <Text className="flex-1 text-subhead text-text">
              {rejectedSync === 1
                ? t("1 modification a été refusée par le serveur : elle n'est pas sauvegardée en ligne. Si ça persiste, contacte le support.")
                : t("{rejectedSync} modifications ont été refusées par le serveur : elles ne sont pas sauvegardées en ligne. Si ça persiste, contacte le support.", { rejectedSync: rejectedSync })}
            </Text>
            <RetryButton tone="danger" onRetry={async () => onRetryRejected()} />
          </View>
        </FadeInView>
      ) : null}

      {/* Modification faite hors ligne remplacée par une version plus récente
          faite sur un autre appareil : la plus récente gagne, et on le dit
          plutôt que de laisser la saisie disparaître (cf.
          lib/writeConflicts.ts). */}
      {conflictSync > 0 ? (
        <FadeInView delay={60}>
          <View className="flex-row items-center gap-3 rounded-card border border-border bg-surface p-4">
            <MaterialCommunityIcons name="sync-alert" size={20} color={colors.primary} />
            <Text className="flex-1 text-subhead text-text">
              {conflictSync === 1
                ? t("1 modification faite hors ligne a été remplacée par une version plus récente, faite sur un autre appareil.")
                : t("{conflictSync} modifications faites hors ligne ont été remplacées par des versions plus récentes, faites sur un autre appareil.", { conflictSync: conflictSync })}
            </Text>
            <TouchableOpacity accessibilityRole="button" onPress={clearWriteConflicts} hitSlop={8}>
              <Text className="text-subhead font-bold text-primary">{t("OK")}</Text>
            </TouchableOpacity>
          </View>
        </FadeInView>
      ) : null}
    </>
  );
}

/**
 * « Réessayer » qui répond : vibration, puis « Un instant… » et bouton
 * désactivé le temps de la tentative (au moins un court instant, pour que le
 * retour se voie même quand la tentative est immédiate).
 */
function RetryButton({ tone, onRetry }: { tone: "warning" | "danger"; onRetry: () => Promise<unknown> | void }) {
  const [busy, setBusy] = useState(false);
  async function run() {
    if (busy) return;
    hapticTap();
    setBusy(true);
    const minDelay = new Promise((r) => setTimeout(r, 600));
    try {
      await Promise.all([Promise.resolve(onRetry()).catch(() => {}), minDelay]);
    } finally {
      setBusy(false);
    }
  }
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityState={{ disabled: busy }}
      disabled={busy}
      onPress={() => void run()}
      hitSlop={12}
      className="min-h-[44px] justify-center"
    >
      <Text className={`text-subhead font-bold ${tone === "warning" ? "text-warning" : "text-danger"}`}>
        {busy ? t("Un instant…") : t("Réessayer")}
      </Text>
    </TouchableOpacity>
  );
}
