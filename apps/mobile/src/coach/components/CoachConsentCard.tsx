import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { PrimaryButton } from "@/components/onboarding";
import { useThemeColors } from "@/theme/ThemeProvider";
import { openLegalPage } from "@/lib/links";
import { track } from "@/lib/analytics";
import { hapticSelection, hapticSuccess } from "@/lib/haptics";
import { animateNextLayout } from "@/lib/motion";
import { useCoachConsent } from "@/coach/useCoachConsent";
import { CoachMascot } from "@/components/CoachMascot";
import { t } from "@/i18n";

/**
 * Demande d'accord avant le premier envoi du carnet à l'IA (cf.
 * coach/consent.ts, règle 5.1.2(i) de l'App Store). Dit CE qui part, À QUI et
 * où, ce qui n'est pas envoyé ni gardé, et que l'IA peut se tromper — chaque
 * phrase reprend la politique de confidentialité (apps/api/.../confidentialite). Tant qu'elle n'est pas acceptée, rien ne
 * quitte le téléphone.
 *
 * `onDecline` : « Pas maintenant » (ferme la demande, sans rien envoyer).
 */
export function CoachConsentCard({ onDecline }: { onDecline?: () => void }) {
  const colors = useThemeColors();
  const { grant } = useCoachConsent();

  async function accept() {
    await grant();
    hapticSuccess();
    animateNextLayout();
    track("coach_consent_given");
  }

  const rows: { icon: keyof typeof MaterialCommunityIcons.glyphMap; text: string }[] = [
    { icon: "horse-variant", text: t("Pour te répondre, le coach envoie des faits sur ton cheval (âge, niveau, séances, soins, santé, météo) et le texte de tes questions.") },
    { icon: "eye-off-outline", text: t("Jamais son nom, le tien, ton e-mail, ses numéros d'identification ni tes notes libres.") },
    { icon: "earth", text: t("Ils passent par nos serveurs, puis vont à Anthropic (Claude), notre prestataire d'intelligence artificielle, aux États-Unis.") },
    { icon: "lock-outline", text: t("Anthropic n'utilise pas ces données pour entraîner ses modèles et ne les garde que peu de temps, selon ses conditions. Nous ne gardons pas le texte de tes questions.") },
    { icon: "heart-outline", text: t("N'écris rien sur ta propre santé ni sur celle d'une autre personne.") },
    { icon: "stethoscope", text: t("Le coach est une IA : il peut se tromper. Il ne pose aucun diagnostic, ne donne ni traitement ni dose, et ne remplace ni ton vétérinaire ni ton enseignant.") },
    { icon: "undo-variant", text: t("Tu peux retirer ton accord à tout moment depuis l'écran du coach : le coach s'arrête, le reste de l'app continue.") },
  ];

  return (
    <View className="gap-4 rounded-card border border-border bg-surface p-5 shadow-card" testID="coach-consent">
      <View className="flex-row items-center gap-3">
        <CoachMascot size={52} talkKey="consent" />
        <Text className="flex-1 font-display text-title2 text-text" accessibilityRole="header">
          {t("Autoriser Gin, ton coach IA ?")}
        </Text>
      </View>
      <View className="gap-3">
        {rows.map((r) => (
          <View key={r.icon} className="flex-row gap-3">
            <MaterialCommunityIcons name={r.icon} size={20} color={colors.primary} />
            <Text className="flex-1 text-subhead leading-5 text-text">{r.text}</Text>
          </View>
        ))}
      </View>
      <PrimaryButton label={t("J'autorise")} onPress={() => void accept()} testID="coach-consent-accept" />
      <View className="flex-row flex-wrap items-center justify-between gap-3">
        {onDecline ? (
          <TouchableOpacity
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => {
              hapticSelection();
              track("coach_consent_declined");
              onDecline();
            }}
          >
            <Text className="text-subhead font-semibold text-muted">{t("Pas maintenant")}</Text>
          </TouchableOpacity>
        ) : (
          <View />
        )}
        <TouchableOpacity accessibilityRole="link" hitSlop={8} onPress={() => void openLegalPage("privacy")}>
          <Text className="text-subhead font-semibold text-link">{t("Politique de confidentialité")}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
