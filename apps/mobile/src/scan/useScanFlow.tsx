import { useState } from "react";
import { ActivityIndicator, Alert, Modal, View } from "react-native";
import { Text } from "@/components/AppText";
import { useThemeColors } from "@/theme/ThemeProvider";
import { discardScanPhoto, pickDocumentForScan } from "@/lib/imagePicker";
import { getScanStatus, scanDocument, sendScanConsent } from "@/scan/scanApi";
import { scanDraftToForms, scanSummary } from "@/scan/scanDraft";
import { openPaywall } from "@/subscription/paywall";
import { hapticError, hapticSuccess } from "@/lib/haptics";
import { track } from "@/lib/analytics";
import { LANG, t } from "@/i18n";

type Forms = ReturnType<typeof scanDraftToForms>;

const pad = (n: number) => String(n).padStart(2, "0");
const isoToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

function ask(title: string, message: string, ok: string): Promise<boolean> {
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: t("Annuler"), style: "cancel", onPress: () => resolve(false) },
      { text: ok, onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) })
  );
}

/**
 * Scan IA d'un document depuis « + » (1.4.0) : disponibilité et quota, accord
 * (une fois), photo, lecture par l'IA via l'API Horsetrack, puis le formulaire
 * existant de soin ou de dépense prérempli — rien n'est enregistré sans que
 * l'utilisateur le valide. 3 scans offerts, puis Premium (paywall « scan »).
 */
export function useScanFlow({
  onAppointment,
  onExpense,
  keepPhoto,
}: {
  onAppointment: (v: NonNullable<Forms["appointment"]>) => void;
  onExpense: (v: NonNullable<Forms["expense"]> & { fileUri: string | null }) => void;
  /** Premium (coffre-fort) : la photo est jointe à la dépense comme facture. */
  keepPhoto: boolean;
}) {
  const [busy, setBusy] = useState(false);

  async function start() {
    if (busy) return;
    track("scan_started");
    const status = await getScanStatus();
    if (!status || !status.available) {
      Alert.alert(t("Scan indisponible"), status ? t("Le scan est en pause pour le moment. Réessaie plus tard.") : t("Il faut une connexion à internet pour scanner un document."));
      return;
    }
    if (status.free && status.scansLeft <= 0) {
      openPaywall("scan", { feature: "scan" });
      return;
    }
    if (!status.consent) {
      const ok = await ask(
        t("Autoriser le scan IA ?"),
        t("La photo du document est envoyée à notre serveur et lue par une intelligence artificielle (Claude, d'Anthropic), puis effacée. Rien n'est enregistré sans ta validation. Ne scanne que ce que tu acceptes de transmettre."),
        t("Autoriser")
      );
      track("scan_consent", { granted: ok });
      if (!ok || !(await sendScanConsent(true))) return;
    }
    const photo = await pickDocumentForScan();
    if (!photo) return;

    setBusy(true);
    const result = await scanDocument({ base64: photo.base64, lang: LANG === "fr" ? "fr" : "en", today: isoToday() }).finally(() => setBusy(false));
    track("scan_result", { status: result.status, care: result.status === "ok" ? (result.draft.careType ?? "") : "", amount: result.status === "ok" && result.draft.amountEur !== null });

    if (result.status !== "ok") discardScanPhoto(photo.uri);
    if (result.status === "premium") return openPaywall("scan", { feature: "scan" });
    if (result.status !== "ok") {
      hapticError();
      const messages: Record<string, string> = {
        unreadable: t("Je n'arrive pas à lire ce document. Reprends une photo bien à plat, nette et éclairée."),
        quota: t("Tu as atteint le nombre de scans du mois. Ils reviennent le mois prochain."),
        too_large: t("Cette photo est trop lourde. Reprends-la directement avec l'appareil photo."),
        offline: t("Il faut une connexion à internet pour scanner un document."),
      };
      Alert.alert(t("Scan"), messages[result.status] ?? t("Le scan n'a pas abouti. Réessaie dans un instant."));
      return;
    }

    const forms = scanDraftToForms(result.draft);
    if (!forms.appointment && !forms.expense) {
      discardScanPhoto(photo.uri);
      hapticError();
      Alert.alert(t("Scan"), t("J'ai lu le document mais je n'y trouve ni soin ni montant à noter."));
      return;
    }
    hapticSuccess();
    const left = result.free ? (result.scansLeft === 1 ? t("Il te reste 1 scan offert.") : t("Il te reste {n} scans offerts.", { n: result.scansLeft })) : "";
    const buttons: { text: string; style?: "cancel"; onPress: () => void }[] = [];
    if (forms.appointment) {
      const appt = forms.appointment;
      buttons.push({
        text: t("Noter le soin"),
        onPress: () => {
          track("scan_applied", { target: "care" });
          discardScanPhoto(photo.uri);
          onAppointment(appt);
        },
      });
    }
    if (forms.expense) {
      const exp = forms.expense;
      buttons.push({
        text: t("Noter la dépense"),
        onPress: () => {
          track("scan_applied", { target: "expense" });
          if (!keepPhoto) discardScanPhoto(photo.uri);
          onExpense({ ...exp, fileUri: keepPhoto ? photo.uri : null });
        },
      });
    }
    buttons.push({
      text: t("Annuler"),
      style: "cancel",
      onPress: () => {
        track("scan_applied", { target: "none" });
        discardScanPhoto(photo.uri);
      },
    });
    Alert.alert(t("Voici ce que j'ai lu"), [scanSummary(result.draft), t("Tu pourras tout vérifier avant d'enregistrer."), left].filter(Boolean).join("\n\n"), buttons);
  }

  return { start, busy, overlay: <ScanBusy visible={busy} /> };
}

function ScanBusy({ visible }: { visible: boolean }) {
  const colors = useThemeColors();
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View className="flex-1 items-center justify-center bg-black/40" accessibilityViewIsModal>
        <View className="items-center gap-3 rounded-card bg-surface px-8 py-6" accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.primary} />
          <Text className="text-subhead font-semibold text-text">{t("Lecture du document…")}</Text>
        </View>
      </View>
    </Modal>
  );
}
