import { useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { DropdownField } from "@/components/DropdownField";
import { DatePickerField } from "@/components/DatePickerField";
import { Field } from "@/components/Field";
import { INJURY_TYPES, OTHER_OPTION, RECOVERY_STATUSES } from "@/onboarding/options";
import { formatDate } from "@/lib/dateFormat";
import { colors } from "@/theme/colors";
import type { HorseRecoveryStatus } from "@/onboarding/store";
import { t } from "@/i18n";

const INPUT = "rounded-field border border-border bg-surface p-4 text-body text-text";

export type InjuryEntry = {
  key: string;
  type: string;
  occurredAt: Date | null;
  recoveryStatus: HorseRecoveryStatus | null;
  note: string;
};

function recoveryLabel(status: HorseRecoveryStatus | null): string {
  return RECOVERY_STATUSES.find((s) => s.value === status)?.label ?? "—";
}

/**
 * Section autonome "Historique de blessures" : liste + mini-formulaire d'ajout
 * (type, date, état de récupération, note) — réutilisée par l'onboarding, par
 * l'ajout de cheval depuis le Profil, et par l'écran Santé (cf. audit du
 * 2026-09-19 : ces blessures étaient saisies puis introuvables), pour garder
 * tous les parcours à parité.
 *
 * `onMarkRecovered` : affiche un raccourci "Marquer comme rétablie" sur les
 * blessures pas encore guéries (l'écran Santé, où on suit l'évolution).
 * `readOnly` : liste seule, sans ajout/retrait — cheval partagé avec
 * l'utilisateur, dont il n'est pas propriétaire.
 */
export function InjuryHistoryField({
  injuries,
  onAdd,
  onRemove,
  onMarkRecovered,
  readOnly = false,
}: {
  injuries: InjuryEntry[];
  onAdd: (entry: Omit<InjuryEntry, "key">) => void;
  onRemove: (key: string) => void;
  onMarkRecovered?: (key: string) => void;
  readOnly?: boolean;
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [type, setType] = useState<string | null>(null);
  const [customType, setCustomType] = useState("");
  const [occurredAt, setOccurredAt] = useState<Date | null>(null);
  const [recoveryStatus, setRecoveryStatus] = useState<HorseRecoveryStatus | null>(null);
  const [note, setNote] = useState("");

  const finalType = type === OTHER_OPTION ? customType.trim() : type ?? "";
  const canSave = finalType.length > 0 && recoveryStatus !== null;

  function resetForm() {
    setType(null);
    setCustomType("");
    setOccurredAt(null);
    setRecoveryStatus(null);
    setNote("");
    setFormOpen(false);
  }

  function saveInjury() {
    if (!canSave) return;
    onAdd({ type: finalType, occurredAt, recoveryStatus, note: note.trim() });
    resetForm();
  }

  return (
    <View className="gap-3">
      <Text className="text-subhead font-semibold text-muted">{t("Historique de blessures")}</Text>

      {injuries.length === 0 && readOnly ? <Text className="text-subhead text-muted">{t("Aucune blessure enregistrée.")}</Text> : null}

      {injuries.map((injury) => (
        <View key={injury.key} className="gap-1 rounded-card border border-border bg-surface p-4">
          <View className="flex-row items-start justify-between">
            <Text className="flex-1 text-body font-bold text-text">{t(injury.type)}</Text>
            {readOnly ? null : (
              <TouchableOpacity
                onPress={() => onRemove(injury.key)}
                hitSlop={8}
                accessibilityLabel={t("Retirer {type}", { type: t(injury.type) })}
                accessibilityRole="button"
              >
                <MaterialCommunityIcons name="close" size={16} color={colors.danger} accessibilityElementsHidden />
              </TouchableOpacity>
            )}
          </View>
          <Text className="text-subhead text-muted">
            {injury.occurredAt ? formatDate(injury.occurredAt) : t("Date non précisée")} ·{" "}
            {recoveryLabel(injury.recoveryStatus)}
          </Text>
          {injury.note ? <Text className="text-subhead text-text">{injury.note}</Text> : null}
          {!readOnly && onMarkRecovered && injury.recoveryStatus !== "RECOVERED" ? (
            <TouchableOpacity
              onPress={() => onMarkRecovered(injury.key)}
              hitSlop={8}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={t("Marquer {type} comme rétablie", { type: t(injury.type) })}
              className="mt-1 flex-row items-center gap-2 self-start"
            >
              <MaterialCommunityIcons name="check-circle-outline" size={16} color={colors.success} />
              <Text className="text-subhead font-semibold text-success">{t("Marquer comme rétablie")}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ))}

      {readOnly ? null : formOpen ? (
        <View className="gap-4 rounded-card border border-dashed border-primary p-4">
          <DropdownField
            label={t("Type de blessure")}
            options={INJURY_TYPES}
            value={type}
            onChange={setType}
            placeholder={t("Sélectionner un type")}
          />
          {type === OTHER_OPTION ? (
            <TextInput
              className={INPUT}
              placeholder={t("Précise le type de blessure")}
              value={customType}
              onChangeText={setCustomType}
            />
          ) : null}

          <DatePickerField label={t("Date approximative (optionnel)")} value={occurredAt} onChange={setOccurredAt} />

          <DropdownField
            label={t("État de récupération")}
            options={RECOVERY_STATUSES}
            value={recoveryStatus}
            onChange={setRecoveryStatus}
            placeholder={t("Sélectionner un état")}
          />

          <Field label={t("Note (optionnel)")}>
            <TextInput
              className={INPUT}
              placeholder={t("Détails utiles à garder en tête")}
              value={note}
              onChangeText={setNote}
              multiline
              numberOfLines={3}
              style={{ minHeight: 80, textAlignVertical: "top" }}
            />
          </Field>

          <View className="flex-row gap-3">
            <TouchableOpacity accessibilityRole="button"
              onPress={resetForm}
              activeOpacity={0.8}
              className="flex-1 items-center rounded-full border border-border p-4"
            >
              <Text className="text-subhead font-semibold text-muted">{t("Annuler")}</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button"
              onPress={saveInjury}
              disabled={!canSave}
              activeOpacity={0.85}
              className={`flex-1 items-center rounded-card p-4 ${canSave ? "bg-primary" : "bg-border"}`}
            >
              <Text className={`text-subhead font-bold ${canSave ? "text-on-primary" : "text-muted"}`}>
                {t("Ajouter à l'historique")}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <TouchableOpacity accessibilityRole="button"
          onPress={() => setFormOpen(true)}
          activeOpacity={0.8}
          className="flex-row items-center justify-center gap-2 rounded-card border border-dashed border-primary p-4"
        >
          <MaterialCommunityIcons name="plus" size={20} color={colors.primary} />
          <Text className="text-body font-semibold text-primary">{t("Ajouter une blessure passée")}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}
