import { useState } from "react";
import { LIST_PAGE_SIZE, ShowMoreButton } from "@/components/ShowMoreButton";
import { Alert, TouchableOpacity, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { useLocalSearchParams } from "expo-router";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { Screen } from "@/components/Screen";
import { FadeInView } from "@/components/FadeInView";
import { Field } from "@/components/Field";
import { DatePickerField } from "@/components/DatePickerField";
import { PickerOverlaySlot } from "@/components/PickerOverlay";
import { PrimaryButton } from "@/components/onboarding";
import { AddToggle } from "@/components/FormChips";
import { useThemeColors } from "@/theme/ThemeProvider";
import { formatDate } from "@/lib/dateFormat";
import { useHorses } from "@/horses/store";
import { useHorseRights } from "@/horses/useHorseRights";
import { useWeight } from "@/horses/weightStore";
import { t } from "@/i18n";
import { SubScreenHeader } from "@/components/SubScreenHeader";
import { GroupLabel } from "@/components/SectionHeader";

const CARD = "rounded-card bg-surface p-5 shadow-card";
const INPUT = "rounded-field border border-border bg-surface p-4 text-body text-text";

/**
 * Suivi de poids (audit produit post-V1, phase 5) — un historique de mesures
 * par cheval, volontairement simple : ni graphique, ni module médical, juste
 * le poids actuel, la tendance depuis la dernière mesure, et la liste des
 * mesures passées (cf. horses/weightStore.tsx pour la persistance/sync).
 */
export default function HorseWeightScreen() {
  const colors = useThemeColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { horses, selectedHorse } = useHorses();
  const { measurements, addMeasurement, deleteMeasurement } = useWeight();

  const horse = horses.find((h) => h.id === id);
  // Pesée : un soin courant (groom, véto compris), cf. lib/permissions.ts.
  const rights = useHorseRights();
  const isActiveHorse = selectedHorse?.id === id;

  const [showForm, setShowForm] = useState(false);
  // Historique des pesées par pages (cf. ShowMoreButton).
  const [shownWeights, setShownWeights] = useState(LIST_PAGE_SIZE);
  const [weightInput, setWeightInput] = useState("");
  const [date, setDate] = useState<Date | null>(new Date());

  if (!horse) {
    return (
      <Screen>
        <FadeInView>
          <View className={`${CARD} items-center gap-2`}>
            <MaterialCommunityIcons name="horse-variant" size={28} color={colors.textMuted} />
            <Text className="text-subhead text-muted">{t("Ce cheval est introuvable.")}</Text>
          </View>
        </FadeInView>
      </Screen>
    );
  }

  const horseMeasurements = measurements
    .filter((m) => m.horseId === horse.id)
    .sort((a, b) => b.date.getTime() - a.date.getTime());
  const previous = horseMeasurements[1] ?? null;
  const trend = previous ? horseMeasurements[0].weightKg - previous.weightKg : null;

  function handleAdd() {
    const parsed = Number(weightInput.replace(",", "."));
    if (!Number.isFinite(parsed) || parsed <= 0 || !date) return;
    // Le suivi de poids est rattaché au cheval sélectionné globalement (cf.
    // weightStore.tsx addMeasurement) — même garantie que Quick Add/Journal :
    // pas de deuxième sélection si ce n'est pas le cheval actif.
    if (!isActiveHorse) {
      Alert.alert(
        t("Cheval non actif"),
        t("Sélectionne d'abord {name} comme cheval actif (Chevaux) pour lui ajouter une mesure.", { name: horse!.name })
      );
      return;
    }
    addMeasurement(Math.round(parsed), date);
    setWeightInput("");
    setDate(new Date());
    setShowForm(false);
  }

  function confirmDelete(measurementId: string) {
    Alert.alert(t("Supprimer cette mesure ?"), t("Cette action est définitive."), [
      { text: t("Annuler"), style: "cancel" },
      { text: t("Supprimer"), style: "destructive", onPress: () => deleteMeasurement(measurementId) },
    ]);
  }

  return (
    <>
      <Screen>
        <FadeInView>
          <SubScreenHeader title={t("Poids")} />
        </FadeInView>

        <FadeInView delay={60}>
          <View className={`${CARD} items-center gap-2`}>
            {horse.weightKg ? (
              <>
                <Text className="text-4xl font-display-bold text-text">{horse.weightKg} {t(" kg")}</Text>
                {horseMeasurements[0] ? (
                  <Text className="text-subhead text-muted">{t("Dernière mesure : ")}{formatDate(horseMeasurements[0].date)}</Text>
                ) : null}
                {trend !== null ? (
                  <View className="mt-1 flex-row items-center gap-1">
                    <MaterialCommunityIcons
                      name={trend > 0 ? "trending-up" : trend < 0 ? "trending-down" : "trending-neutral"}
                      size={16}
                      color={trend > 0 ? colors.warning : trend < 0 ? colors.accent : colors.textMuted}
                    />
                    <Text className="text-subhead font-semibold text-muted">
                      {trend > 0 ? "+" : ""}
                      {trend} {t(" kg depuis la mesure précédente")}
                    </Text>
                  </View>
                ) : null}
              </>
            ) : (
              <Text className="text-subhead text-muted">{t("Aucune mesure pour l'instant.")}</Text>
            )}
          </View>
        </FadeInView>

        <FadeInView delay={100}>
          {showForm ? (
            <View className={`${CARD} gap-3`}>
              <Text className="text-subhead font-bold uppercase tracking-wide text-link">{t("Nouvelle mesure")}</Text>
              <Field label={t("Poids (kg)")}>
                <TextInput
                  className={INPUT}
                  placeholder={t("Ex : 540")}
                  value={weightInput}
                  onChangeText={setWeightInput}
                  keyboardType="decimal-pad"
                />
              </Field>
              <DatePickerField label={t("Date")} value={date} onChange={setDate} />
              <View className="flex-row gap-2">
                <TouchableOpacity accessibilityRole="button"
                  onPress={() => setShowForm(false)}
                  className="flex-1 items-center rounded-full border border-border p-4"
                >
                  <Text className="text-body font-semibold text-muted">{t("Annuler")}</Text>
                </TouchableOpacity>
                <View className="flex-1">
                  <PrimaryButton
                    label={t("Ajouter")}
                    disabled={!weightInput.trim() || !date}
                    onPress={handleAdd}
                  />
                </View>
              </View>
            </View>
          ) : rights.can(horse.id, "add_care") ? (
            <AddToggle label={t("Ajouter une mesure")} onPress={() => setShowForm(true)} color={colors.primary} />
          ) : null}
        </FadeInView>

        {horseMeasurements.length > 0 ? (
          <FadeInView delay={140}>
            <View className="gap-2">
              <GroupLabel>{t("Historique")}</GroupLabel>
              {horseMeasurements.slice(0, shownWeights).map((m) => (
                <View key={m.id} className={`${CARD} flex-row items-center justify-between`}>
                  <View className="gap-0.5">
                    <Text className="text-body font-bold text-text">{m.weightKg} {t(" kg")}</Text>
                    <Text className="text-subhead text-muted">{formatDate(m.date)}</Text>
                  </View>
                  {rights.weight(m) ? (
                  <TouchableOpacity
                    onPress={() => confirmDelete(m.id)}
                    hitSlop={8}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityLabel={t("Supprimer la pesée du {formatDate}", { formatDate: formatDate(m.date) })}
                  >
                    <MaterialCommunityIcons name="trash-can-outline" size={20} color={colors.textMuted} />
                  </TouchableOpacity>
                  ) : null}
                </View>
              ))}
              {horseMeasurements.length > shownWeights ? (
                <ShowMoreButton
                  hidden={horseMeasurements.length - shownWeights}
                  label={t("Afficher la suite")}
                  onPress={() => setShownWeights((n) => n + LIST_PAGE_SIZE)}
                />
              ) : null}
            </View>
          </FadeInView>
        ) : null}
      </Screen>
      <PickerOverlaySlot />
    </>
  );
}
