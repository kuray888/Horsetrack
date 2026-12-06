import { parseAmount } from "@/lib/parseAmount";
import { useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { colors } from "@/theme/colors";
import { formatDate } from "@/lib/dateFormat";
import { Field } from "@/components/Field";
import { DatePickerField } from "@/components/DatePickerField";
import { PrimaryButton } from "@/components/onboarding";
import { ChipSelect, AddToggle } from "@/components/FormChips";
import { Locked } from "@/components/Locked";
import { AttachmentPreview } from "@/agenda/components/AttachmentPreview";
import { HorseMultiSelect } from "@/horses/components/HorseMultiSelect";
import { HorseTargetNotice } from "@/horses/components/HorseTargetNotice";
import { FormDetails } from "@/components/FormDetails";
import { needsExplicitHorseChoice, resolveTargetHorseIds, shouldOfferHorseChoice } from "@/horses/selectableHorses";
import type { Appointment, ExpenseCategory } from "@/agenda/store";
import { EXPENSE_META } from "@/agenda/meta";
import { AmountModeField } from "@/agenda/components/AmountModeField";
import type { ExpenseFormValue } from "@/agenda/hooks/useExpenseForm";
import { animateNextLayout } from "@/lib/motion";
import { t } from "@/i18n";
import { DateShortcuts } from "@/components/DateShortcuts";
import { expenseMissingHint, pastDateChoices } from "@/agenda/formDefaults";

const CARD = "rounded-card bg-surface p-5 shadow-card";
const INPUT = "rounded-field border border-border bg-surface p-4 text-body text-text";

/** Formulaire de dépense (création/édition) d'AgendaScreen — JSX extrait tel
 * quel (cf. plan Phase 3 Étape 1), aucun changement de comportement.
 * `suggestedAppointmentFor` reste une prop (calculée dans AgendaScreen à
 * partir de `horseAppointments`, pas de l'état du formulaire lui-même). */
export function ExpenseForm({
  show,
  form,
  setForm,
  editingExpenseId,
  suggestedAppointmentFor,
  selectableHorses = [],
  fallbackHorseIds = [],
  targetHorseName = null,
  onOpen,
  onCancel,
  onSubmit,
  onPickPhoto,
}: {
  show: boolean;
  form: ExpenseFormValue;
  setForm: (updater: (f: ExpenseFormValue) => ExpenseFormValue) => void;
  editingExpenseId: string | null;
  /** `horseId` = le cheval effectivement visé par la dépense : le rapprochement
   * doit porter sur SES rendez-vous, pas sur ceux du cheval actif (sinon une
   * dépense pour B se liait au vaccin de A). Les écrans cadrés sur un seul
   * cheval peuvent ignorer ce second argument. */
  suggestedAppointmentFor: (category: ExpenseCategory, horseId: string | null) => Appointment | null;
  /** Cf. AppointmentForm, même rôle et même provenance (useSelectableHorses). */
  selectableHorses?: { id: string; name: string }[];
  fallbackHorseIds?: string[];
  /** Cf. AppointmentForm : cheval rappelé en tête du formulaire. */
  targetHorseName?: string | null;
  onOpen: () => void;
  onCancel: () => void;
  onSubmit: () => void;
  onPickPhoto: () => void;
}) {
  // Cf. AppointmentForm : hook avant le garde `!show` (le composant reste
  // monté), et réaligné au passage création ↔ édition.
  const [showDetails, setShowDetails] = useState(!!editingExpenseId);
  const [syncedEditingId, setSyncedEditingId] = useState(editingExpenseId);
  if (editingExpenseId !== syncedEditingId) {
    setSyncedEditingId(editingExpenseId);
    setShowDetails(!!editingExpenseId);
  }

  if (!show) {
    return <AddToggle label={t("Ajouter une dépense")} onPress={onOpen} color={colors.primary} />;
  }

  const offerHorseChoice = !editingExpenseId && shouldOfferHorseChoice(selectableHorses, fallbackHorseIds);
  const targetIds = offerHorseChoice
    ? resolveTargetHorseIds(form.horseIds, selectableHorses, fallbackHorseIds)
    : fallbackHorseIds;
  // Modifier une dépense n'en crée qu'une : jamais de choix de chevaux ni de
  // répartition, même si la cible par défaut de l'écran couvre plusieurs chevaux.
  const targetCount = editingExpenseId ? 1 : Math.max(1, targetIds.length);
  // Cf. AppointmentForm : en vue « Tous », rien n'est visé tant que rien
  // n'est coché.
  const missingHorseChoice =
    !editingExpenseId && needsExplicitHorseChoice(form.horseIds, selectableHorses, fallbackHorseIds);
  const parsedAmount = parseAmount(form.amount) ?? 0;
  /** Cf. components/FormDetails.tsx : ce qui est replié doit rester lisible
   * d'un coup d'œil. */
  const detailsSummary = [
    form.notes.trim() ? t("avec note") : t("sans note"),
    form.fileUri ? t("facture jointe") : null,
    form.appointmentId ? t("lié à un rendez-vous") : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <View className={`${CARD} gap-3`}>
      <Text className="text-subhead font-bold uppercase tracking-wide text-link">
        {editingExpenseId ? t("Modifier la dépense") : t("Nouvelle dépense")}
      </Text>
      {offerHorseChoice ? null : <HorseTargetNotice horseName={targetHorseName} />}
      {/* Le montant d'abord, en grand : c'est la seule chose qu'on tape. */}
      <View className="items-center gap-1 py-2" accessible={false}>
        <View className="flex-row items-baseline justify-center gap-1">
          <TextInput
            className="min-w-[40px] text-center font-display text-large text-text"
            placeholder="0"
            value={form.amount}
            onChangeText={(amount) => setForm((f) => ({ ...f, amount }))}
            keyboardType="decimal-pad"
            accessibilityLabel={t("Montant (€)")}
          />
          <Text className="font-display text-title1 text-muted">€</Text>
        </View>
        <Text className="text-footnote text-muted">{t("Montant (€)")}</Text>
      </View>
      <Field label={t("Catégorie")}>
        <ChipSelect
          options={Object.entries(EXPENSE_META).map(([value, meta]) => ({
            value: value as ExpenseCategory,
            label: meta.label,
            icon: meta.icon,
          }))}
          value={form.category}
          onChange={(category) => setForm((f) => ({ ...f, category, appointmentId: null }))}
        />
      </Field>
      {offerHorseChoice ? (
        <HorseMultiSelect
          horses={selectableHorses}
          fallbackIds={fallbackHorseIds}
          value={form.horseIds}
          // Le lien vers un rendez-vous est propre à UN cheval : changer les
          // chevaux cochés invalide celui qui aurait été choisi pour l'ancien.
          onChange={(horseIds) => setForm((f) => ({ ...f, horseIds, appointmentId: null }))}
        />
      ) : null}
      <AmountModeField
        mode={form.amountMode}
        onChange={(amountMode) => setForm((f) => ({ ...f, amountMode }))}
        horseCount={targetCount}
        amount={parsedAmount}
        noun={t("dépenses")}
      />
      <DatePickerField label={t("Date")} value={form.date} onChange={(date) => setForm((f) => ({ ...f, date }))} />
      <DateShortcuts choices={pastDateChoices(new Date())} value={form.date} onPick={(date) => setForm((f) => ({ ...f, date }))} />
      <FormDetails open={showDetails} onToggle={() => setShowDetails((v) => !v)} summary={detailsSummary}>
      <View className="gap-2">
        <Text className="text-footnote font-semibold uppercase tracking-wide text-muted">{t("Notes (optionnel)")}</Text>
        <TextInput
          className={INPUT}
          placeholder={t("Ex : Vermifuge d'automne")}
          value={form.notes}
          onChangeText={(notes) => setForm((f) => ({ ...f, notes }))}
        />
      </View>
      {(() => {
        // Un rendez-vous n'appartient qu'à un cheval : le rapprochement n'a
        // plus de sens dès que la dépense en vise plusieurs (cf.
        // handleSubmitExpense, qui écarte alors `appointmentId`).
        if (targetCount > 1) return null;
        const suggestion = suggestedAppointmentFor(form.category, targetIds[0] ?? null);
        if (!suggestion) return null;
        const linked = form.appointmentId === suggestion.id;
        return (
          <TouchableOpacity accessibilityRole="checkbox" accessibilityState={{ checked: linked }}
            onPress={() => setForm((f) => ({ ...f, appointmentId: linked ? null : suggestion.id }))}
            activeOpacity={0.8}
            className={`flex-row items-center gap-2 rounded-card border p-3 ${
              linked ? "border-primary bg-highlight" : "border-dashed border-border"
            }`}
          >
            <MaterialCommunityIcons
              name={linked ? "check-circle-outline" : "link-variant"}
              size={20}
              color={linked ? colors.primary : colors.textMuted}
            />
            <Text className="flex-1 text-subhead text-text">
              {linked ? t("Lié à ") : t("Lier à ")}
              <Text className="font-semibold">{suggestion.title}</Text> ({formatDate(suggestion.date)})
            </Text>
          </TouchableOpacity>
        );
      })()}
      {editingExpenseId ? (
        <Text className="text-footnote text-muted">
          {t("Le reçu joint se gère depuis la fiche de la dépense, pas depuis ce formulaire.")}
        </Text>
      ) : (
        <Locked message={t("Joins la facture à cette dépense pour la retrouver en deux secondes")} placement="vault" feature="expense_invoice">
          {form.fileUri ? (
            <TouchableOpacity accessibilityRole="button" onPress={onPickPhoto} activeOpacity={0.8} className="gap-2">
              <AttachmentPreview uri={form.fileUri} height={128} />
              <Text className="text-center text-subhead font-semibold text-link">{t("Changer la facture")}</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity accessibilityRole="button"
              onPress={onPickPhoto}
              activeOpacity={0.8}
              className="flex-row items-center justify-center gap-2 rounded-card border border-dashed border-border p-4"
            >
              <MaterialCommunityIcons name="paperclip" size={16} color={colors.textMuted} />
              <Text className="text-subhead font-semibold text-muted">{t("Joindre une facture (photos ou PDF)")}</Text>
            </TouchableOpacity>
          )}
        </Locked>
      )}
      </FormDetails>
      {!missingHorseChoice && expenseMissingHint(form, parsedAmount) ? (
        <Text className="text-center text-footnote text-muted">{expenseMissingHint(form, parsedAmount)}</Text>
      ) : null}
      <View className="flex-row gap-2">
        <TouchableOpacity accessibilityRole="button" onPress={() => {
          animateNextLayout();
          onCancel();
        }} className="flex-1 items-center rounded-full border border-border p-4">
          <Text className="text-body font-semibold text-muted">{t("Annuler")}</Text>
        </TouchableOpacity>
        <View className="flex-1">
          <PrimaryButton
            label={editingExpenseId ? t("Enregistrer") : targetCount > 1 ? t("Ajouter (×{targetCount})", { targetCount: targetCount }) : t("Ajouter")}
            disabled={
              !form.date || !(parsedAmount > 0) || missingHorseChoice
            }
            onPress={onSubmit}
          />
        </View>
      </View>
    </View>
  );
}
