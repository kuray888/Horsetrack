import { useEffect } from "react";
import { Alert, Linking, Share, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { Text } from "@/components/AppText";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { Screen } from "@/components/Screen";
import { ModalHeader } from "@/components/ModalHeader";
import { CoachMascot } from "@/components/CoachMascot";
import { IconChip } from "@/components/IconChip";
import { FadeInView } from "@/components/FadeInView";
import { useThemeColors } from "@/theme/ThemeProvider";
import { saveContact, useContacts, useHorseDetails } from "@/extras/store";
import { useHorses } from "@/horses/store";
import { emergencySheetText } from "@/health/emergencySheet";
import { contactPickerAvailable, pickContact } from "@/lib/contactPicker";
import { EMERGENCY_SIGNS, VITAL_RANGES, emergencyVets, vetFromPicked } from "@/health/emergency";
import { hapticSuccess, hapticTap } from "@/lib/haptics";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";

/**
 * Urgence (1.4.0) : gratuite pour tous, sans connexion (tout est sur le
 * téléphone). Appeler son vétérinaire en un toucher, puis les signes qui
 * doivent faire appeler tout de suite. Jamais de traitement : le seul
 * conseil est d'appeler (cf. health/emergency.ts).
 */
export default function EmergencyScreen() {
  const colors = useThemeColors();
  const contacts = useContacts();
  const vets = emergencyVets(contacts);
  const { selectedHorse: horse } = useHorses();
  const details = useHorseDetails(horse?.id);

  useEffect(() => {
    track("emergency_opened", { vets: vets.length });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function pickVet() {
    hapticTap();
    const picked = await pickContact().catch(() => null);
    const vet = picked ? vetFromPicked(picked) : null;
    if (!picked) return;
    if (!vet) {
      Alert.alert(t("Pas de numéro"), t("Ce contact n'a pas de numéro de téléphone. Choisis-en un autre ou écris le numéro à la main."));
      return;
    }
    saveContact({ name: vet.name, role: "veto", phone: vet.phone, email: "", notes: "", address: "" });
    hapticSuccess();
    track("emergency_vet_picked");
  }

  function call(tel: string, who: "vet" | "112") {
    hapticTap();
    track("emergency_call", { who });
    // Appareil sans téléphonie (iPad, simulateur) : on le dit au lieu d'un rejet muet.
    Linking.openURL(tel).catch(() => Alert.alert(t("Impossible d'appeler depuis cet appareil."), tel.replace("tel:", "")));
  }

  return (
    <Screen edges={["top", "bottom"]} header={<ModalHeader title={t("Urgence")} subtitle={t("Cette page marche sans connexion.")} />}>
      <View className="gap-4 rounded-card border border-danger/30 bg-surface p-5 shadow-card">
        {/* Gin et la croix de secours : on sait d'un coup d'œil où on est. */}
        <View className="flex-row items-center gap-4">
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <CoachMascot size={64} />
            <View className="absolute -right-1 -top-1 h-7 w-7 items-center justify-center rounded-full border-2 border-surface bg-danger">
              <MaterialCommunityIcons name="plus-thick" size={16} color={colors.textOnStatus} />
            </View>
          </View>
          <View className="flex-1 gap-1">
            <Text className="font-display text-title3 text-text" accessibilityRole="header">
              {t("On garde son calme, on appelle")}
            </Text>
            <Text className="text-subhead text-muted">{t("Note l'heure des premiers signes et, si tu peux, sa température. Ne donne rien sans l'avis du vétérinaire.")}</Text>
          </View>
        </View>
        {vets.map((v) => (
          <TouchableOpacity
            key={v.id}
            accessibilityRole="button"
            accessibilityLabel={t("Appeler {name}", { name: v.name })}
            onPress={() => call(v.tel, "vet")}
            className="min-h-[54px] flex-row items-center justify-center gap-2 rounded-full bg-danger px-5"
          >
            <MaterialCommunityIcons name="phone" size={20} color={colors.textOnStatus} />
            <Text className="text-body font-semibold text-on-status">{t("Appeler {name}", { name: v.name })}</Text>
          </TouchableOpacity>
        ))}
        {vets.length === 0 && contactPickerAvailable() ? (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => void pickVet()}
            className="min-h-[54px] flex-row items-center justify-center gap-2 rounded-full bg-primary px-5"
          >
            <MaterialCommunityIcons name="card-account-phone-outline" size={20} color={colors.textOnPrimary} />
            <Text className="text-body font-semibold text-on-primary">{t("Choisir dans mes contacts")}</Text>
          </TouchableOpacity>
        ) : null}
        {vets.length === 0 ? (
          <TouchableOpacity
            accessibilityRole="button"
            onPress={() => router.push("/contacts")}
            className={contactPickerAvailable() ? "items-center py-1" : "min-h-[54px] flex-row items-center justify-center gap-2 rounded-full bg-primary px-5"}
          >
            {contactPickerAvailable() ? (
              <Text className="text-subhead font-semibold text-link">{t("Écrire son numéro à la main")}</Text>
            ) : (
              <>
                <MaterialCommunityIcons name="account-plus-outline" size={20} color={colors.textOnPrimary} />
                <Text className="text-body font-semibold text-on-primary">{t("Ajouter mon vétérinaire")}</Text>
              </>
            )}
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity accessibilityRole="button" onPress={() => call("tel:112", "112")} className="items-center py-1" hitSlop={8}>
          <Text className="text-subhead font-semibold text-link">{t("Une personne est blessée : appeler le 112")}</Text>
        </TouchableOpacity>
      </View>

      <View className="gap-3">
        <Text className="font-display text-title2 text-text" accessibilityRole="header">
          {t("Appelle tout de suite si")}
        </Text>
        <View className="gap-3">
          {EMERGENCY_SIGNS.map((s, i) => (
            <FadeInView key={s.title} delay={Math.min(i * 30, 150)}>
            <View className="flex-row items-start gap-4 rounded-card bg-surface p-4" accessible accessibilityLabel={`${s.title}. ${s.description}`}>
              <IconChip name={s.icon as keyof typeof MaterialCommunityIcons.glyphMap} color={colors.danger} size={44} />
              <View className="flex-1 gap-1">
                <Text className="text-body font-semibold text-text">{s.title}</Text>
                <Text className="text-subhead text-muted">{s.description}</Text>
              </View>
            </View>
            </FadeInView>
          ))}
        </View>
      </View>

      <View className="gap-3">
        <Text className="font-display text-title2 text-text" accessibilityRole="header">
          {t("Repères au repos, cheval adulte")}
        </Text>
        <View className="flex-row gap-3">
          <VitalTile
            icon="thermometer"
            label={t("Température")}
            value={`${String(VITAL_RANGES.temperature.min).replace(".", ",")} – ${String(VITAL_RANGES.temperature.max).replace(".", ",")}`}
            unit="°C"
          />
          <VitalTile icon="heart-pulse" label={t("Pouls")} value={`${VITAL_RANGES.pulse.min} – ${VITAL_RANGES.pulse.max}`} unit={t("battements / min")} />
        </View>
        <Text className="text-footnote italic text-muted">{t("Source : {source}", { source: t("IFCE, Institut français du cheval et de l'équitation") })}</Text>
      </View>
      {horse ? (
        <TouchableOpacity
          accessibilityRole="button"
          testID="emergency-share-sheet"
          onPress={() => {
            hapticTap();
            track("emergency_sheet_shared");
            const vet = vets[0] ? contacts.find((c) => c.id === vets[0].id) : null;
            void Share.share({
              message: emergencySheetText({
                horse,
                identity: details?.identity ?? null,
                feedingNotes: details?.feeding.notes ?? "",
                vet: vet ? { name: vet.name, phone: vet.phone } : null,
                now: new Date(),
              }),
            });
          }}
          className="flex-row items-center justify-center gap-2 rounded-card border border-border p-4"
        >
          <MaterialCommunityIcons name="share-variant" size={20} color={colors.primary} />
          <Text className="text-subhead font-semibold text-primary">{t("Partager la fiche d'urgence de {name}", { name: horse.name })}</Text>
        </TouchableOpacity>
      ) : null}
      <Text className="text-footnote text-muted">{t("Des informations générales, qui ne remplacent pas l'avis de ton vétérinaire.")}</Text>
    </Screen>
  );
}

/** Un repère au repos, en grand : lisible d'un coup d'œil, même stressé. */
function VitalTile({ icon, label, value, unit }: { icon: keyof typeof MaterialCommunityIcons.glyphMap; label: string; value: string; unit: string }) {
  const colors = useThemeColors();
  return (
    <View className="flex-1 gap-2 rounded-card bg-highlight p-4" accessible accessibilityLabel={`${label} : ${value} ${unit}`}>
      <View className="flex-row items-center gap-2">
        <MaterialCommunityIcons name={icon} size={20} color={colors.primary} />
        <Text className="text-footnote font-semibold uppercase tracking-wide text-muted">{label}</Text>
      </View>
      <Text className="font-display text-title2 text-text">{value}</Text>
      <Text className="text-footnote text-muted">{unit}</Text>
    </View>
  );
}
