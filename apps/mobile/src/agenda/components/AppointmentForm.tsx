import { parseAmount } from "@/lib/parseAmount";
import { useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { colors } from "@/theme/colors";
import { Field } from "@/components/Field";
import { DatePickerField } from "@/components/DatePickerField";
import { TimePickerField } from "@/components/TimePickerField";
import { PrimaryButton } from "@/components/onboarding";
import { ChipSelect, AddToggle } from "@/components/FormChips";
import { Locked } from "@/components/Locked";
import { openPaywall } from "@/subscription/paywall";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { useThemeColors } from "@/theme/ThemeProvider";
import { useSubscription } from "@/subscription/store";
import { RecurrenceField } from "@/components/RecurrenceField";
import { FormDetails } from "@/components/FormDetails";
import { HorseMultiSelect } from "@/horses/components/HorseMultiSelect";
import { HorseTargetNotice } from "@/horses/components/HorseTargetNotice";
import { AmountModeField } from "@/agenda/components/AmountModeField";
import {
  MAX_ENTRIES_PER_SUBMIT,
  needsExplicitHorseChoice,
  resolveTargetHorseIds,
  shouldOfferHorseChoice,
} from "@/horses/selectableHorses";
import { computeRecurrenceDates } from "@/lib/recurrence";
import type { ReminderOption } from "@/lib/notifications";
import type { AppointmentType, CompetitionEntry, CompetitionLevel } from "@/agenda/store";
import { defaultInternationalEnd } from "@/planning/eventSpan";
import { APPT_META, HEALTH_APPT_TYPES, REMINDER_META, DISCIPLINE_META } from "@/agenda/meta";
import { creatableAppointmentTypes } from "@/agenda/appointmentTypes";
import type { AppointmentFormValue } from "@/agenda/hooks/useAppointmentForm";
import type { Discipline } from "@/onboarding/store";
import { animateNextLayout } from "@/lib/motion";
import { isSameDate } from "@/lib/dateFormat";
import { applyNextDueShortcut, nextDueShortcuts } from "@/agenda/nextDue";
import { appointmentDateChoices, appointmentMissingHint, withAppointmentDate, withAppointmentType } from "@/agenda/formDefaults";
import { DateShortcuts } from "@/components/DateShortcuts";
import { t } from "@/i18n";
import { ContactShortcuts } from "@/extras/ContactShortcuts";

const CARD = "rounded-card bg-surface p-5 shadow-card";
const INPUT = "rounded-field border border-border bg-surface p-4 text-body text-text";

/** Formulaire de rendez-vous (création/édition) d'AgendaScreen — JSX extrait
 * tel quel (cf. plan Phase 3 Étape 1), aucun changement de comportement.
 * Bascule elle-même entre le bouton "Ajouter" et le formulaire ouvert, comme
 * le faisait le ternaire d'origine dans AgendaScreen. */
export function AppointmentForm({
  careMode = false,
  show,
  form,
  setForm,
  editingApptId,
  submitting,
  selectableHorses = [],
  fallbackHorseIds = [],
  targetHorseName = null,
  reminderUnlocked = false,
  onOpen,
  onCancel,
  onSubmit,
  onAddEntry,
  onUpdateEntry,
  onRemoveEntry,
}: {
  show: boolean;
  form: AppointmentFormValue;
  setForm: (updater: (f: AppointmentFormValue) => AppointmentFormValue) => void;
  editingApptId: string | null;
  /** Ouvert par « Soin » (soin noté) : « Nouveau soin ». */
  careMode?: boolean;
  submitting: boolean;
  /** Chevaux proposables pour créer le même rendez-vous d'un coup. Omis par
   * les écrans déjà cadrés sur un cheval précis (fiche cheval, santé d'un
   * cheval) : le sélecteur n'y apparaît pas, et le rendez-vous part sur le
   * cheval actif comme avant. Doit venir de `useSelectableHorses` (chevaux
   * possédés et non verrouillés), jamais de `horses` brut. */
  selectableHorses?: { id: string; name: string }[];
  /** Chevaux visés tant que rien n'est coché : le cheval actif, ou tous les
   * chevaux proposables en vue « Tous » du Planning. */
  fallbackHorseIds?: string[];
  /** Cheval auquel l'entrée sera rattachée, à rappeler en tête du formulaire
   * (cf. HorseTargetNotice). Omis quand le sélecteur multi-chevaux s'affiche :
   * les cases cochées le disent déjà. */
  targetHorseName?: string | null;
  /** Rappel ouvert malgré un compte gratuit (rappel offert, cf.
   * useAppointmentForm `reminderUnlocked`). */
  reminderUnlocked?: boolean;
  onOpen: () => void;
  onCancel: () => void;
  onSubmit: () => void;
  onAddEntry: () => void;
  onUpdateEntry: (id: string, patch: Partial<CompetitionEntry>) => void;
  onRemoveEntry: (id: string) => void;
}) {
  const { isActiveOrTrialing } = useSubscription();
  const themeColors = useThemeColors();
  // Détails dépliés d'office en édition : replier des champs déjà renseignés
  // les ferait passer pour perdus. À la création, ce qui suffit à enregistrer
  // tient au-dessus (type, cheval, titre, date).
  //
  // Déclaré avant le garde `!show` : ce composant reste monté entre deux
  // ouvertures (il rend juste son bouton « Ajouter »), donc un hook placé
  // après ce `return` ne serait pas appelé à tous les rendus. Et comme il
  // reste monté, l'état initial ne suffit pas : on le réaligne quand on passe
  // de la création à l'édition et retour (même pattern « ajuster l'état
  // pendant le rendu » que planning.tsx).
  const [showDetails, setShowDetails] = useState(!!editingApptId);
  const [syncedEditingId, setSyncedEditingId] = useState(editingApptId);
  if (editingApptId !== syncedEditingId) {
    setSyncedEditingId(editingApptId);
    setShowDetails(!!editingApptId);
  }

  if (!show) {
    return <AddToggle label={t("Ajouter un rendez-vous")} onPress={onOpen} color={colors.primary} />;
  }

  const isConcours = form.type === "concours";
  const isInternational = isConcours && form.competitionLevel === "international";
  const offerHorseChoice = !editingApptId && shouldOfferHorseChoice(selectableHorses, fallbackHorseIds);
  // Nombre d'entrées que la soumission va créer : occurrences de récurrence ×
  // chevaux visés. Doit rester le MÊME calcul que handleSubmitAppointment
  // (cf. sa double boucle), sinon le bouton mentirait sur ce qu'il va faire.
  const occurrenceCount =
    form.recurrence.mode === "custom" && form.date ? computeRecurrenceDates(form.date, form.recurrence).length : 1;
  const targetHorseCount =
    editingApptId
      ? 1
      : Math.max(
          1,
          (offerHorseChoice
            ? resolveTargetHorseIds(form.horseIds, selectableHorses, fallbackHorseIds)
            : fallbackHorseIds
          ).length
        );
  const createCount = occurrenceCount * targetHorseCount;
  const overLimit = !editingApptId && createCount > MAX_ENTRIES_PER_SUBMIT;
  // Vue « Tous » du Planning : aucun cheval visé tant que rien n'est coché
  // (cf. needsExplicitHorseChoice). Le bouton le dit avant l'appui plutôt que
  // de laisser buter sur l'alerte de handleSubmitAppointment.
  const missingHorseChoice = !editingApptId && needsExplicitHorseChoice(form.horseIds, selectableHorses, fallbackHorseIds);
  /** Résumé des champs repliés — ils ont des valeurs préremplies (une heure,
   * un rappel) qui partiraient sinon sans avoir été montrées (cf.
   * components/FormDetails.tsx). */
  const detailsSummary = [
    form.time.trim() || t("sans heure"),
    t("rappel {v}", { v: REMINDER_META[form.reminder].label.toLowerCase() }),
    form.location.trim() ? t("lieu renseigné") : null,
    form.cost.trim() ? `${form.cost.trim()} €` : null,
    !editingApptId && form.type !== "concours" && form.recurrence.mode === "custom" ? t("répété") : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <View className={`${CARD} gap-3`}>
      <Text className="text-subhead font-bold uppercase tracking-wide text-link">
        {editingApptId ? t("Modifier le rendez-vous") : careMode ? t("Nouveau soin") : t("Nouveau rendez-vous")}
      </Text>
      {offerHorseChoice ? null : <HorseTargetNotice horseName={targetHorseName} />}
      <Field label={careMode ? t("Type de soin") : t("Type de rendez-vous")}>
        <ChipSelect
          options={creatableAppointmentTypes(editingApptId ? form.type : null).map((value) => ({
            value: value as AppointmentType,
            label: APPT_META[value].label,
            icon: APPT_META[value].icon,
          }))}
          value={form.type}
          onChange={(type) => setForm((f) => withAppointmentType(f, type))}
        />
      </Field>
      {offerHorseChoice ? (
        <HorseMultiSelect
          horses={selectableHorses}
          fallbackIds={fallbackHorseIds}
          value={form.horseIds}
          onChange={(horseIds) => setForm((f) => ({ ...f, horseIds }))}
        />
      ) : null}
      <Field label={t("Titre")}>
        <TextInput
          className={INPUT}
          placeholder={form.type === "concours" ? t("Ex : CSO de Fontainebleau") : t("Ex : Vaccin annuel")}
          value={form.title}
          onChangeText={(title) => setForm((f) => ({ ...f, title }))}
        />
      </Field>
      <DatePickerField
        label={isInternational ? t("Premier jour") : t("Date")}
        value={form.date}
        onChange={(date) =>
          setForm((f) => ({
            ...withAppointmentDate(f, date, new Date()),
            // Un international garde une fin cohérente : si le premier jour
            // dépasse la fin déjà saisie, on la décale au lieu de la laisser
            // avant le début.
            endDate:
              f.type === "concours" && f.competitionLevel === "international" && (!f.endDate || f.endDate <= date)
                ? defaultInternationalEnd(date)
                : f.endDate,
          }))
        }
      />
      <DateShortcuts
        choices={appointmentDateChoices(form.type, new Date())}
        value={form.date}
        onPick={(date) => setForm((f) => withAppointmentDate(f, date, new Date()))}
      />
      {isConcours ? (
        <>
          <Field label={t("Niveau du concours")}>
            <ChipSelect
              options={[
                { value: "national" as CompetitionLevel, label: t("National"), icon: { name: "flag-outline", color: colors.textMuted } },
                { value: "international" as CompetitionLevel, label: t("International"), icon: { name: "earth", color: colors.textMuted } },
              ]}
              value={form.competitionLevel}
              onChange={(competitionLevel) =>
                setForm((f) => ({
                  ...f,
                  competitionLevel,
                  // Un international dure souvent 4 à 5 jours : on propose 4
                  // jours d'emblée, modifiables. Repasser en national efface la fin.
                  endDate:
                    competitionLevel === "international"
                      ? (f.endDate ?? (f.date ? defaultInternationalEnd(f.date) : null))
                      : null,
                }))
              }
            />
          </Field>
          {isInternational ? (
            <DatePickerField
              label={t("Dernier jour du concours")}
              value={form.endDate}
              onChange={(endDate) => setForm((f) => ({ ...f, endDate }))}
            />
          ) : null}
          {isInternational && form.date && form.endDate && form.endDate <= form.date ? (
            <Text className="text-footnote text-danger">
              {t("Le dernier jour doit être après le premier : sinon le concours sera enregistré sur un seul jour.")}
            </Text>
          ) : null}
        </>
      ) : null}
      <FormDetails open={showDetails} onToggle={() => setShowDetails((v) => !v)} summary={detailsSummary}>
      <TimePickerField label={t("Heure")} value={form.time} onChange={(time) => setForm((f) => ({ ...f, time }))} />
      <Field label={t("Lieu (optionnel)")}>
        <TextInput
          className={INPUT}
          placeholder={t("Ex : Clinique équine du Val")}
          value={form.location}
          onChangeText={(location) => setForm((f) => ({ ...f, location }))}
        />
      </Field>
      {HEALTH_APPT_TYPES.includes(form.type) ? (
        <>
          <Field label={t("Professionnel (optionnel)")}>
            <TextInput
              className={INPUT}
              placeholder={t("Ex : Dr Martin")}
              value={form.professional}
              onChangeText={(professional) => setForm((f) => ({ ...f, professional }))}
            />
            {/* Raccourci depuis le carnet de contacts (cf. app/contacts.tsx). */}
            <ContactShortcuts
              type={form.type}
              selected={form.professional}
              onPick={(name) => setForm((f) => ({ ...f, professional: name }))}
            />
          </Field>
          <Field label={t("Coût (€, optionnel)")}>
            <TextInput
              className={INPUT}
              placeholder={t("Ex : 65")}
              value={form.cost}
              onChangeText={(cost) => setForm((f) => ({ ...f, cost }))}
              keyboardType="decimal-pad"
            />
          </Field>
          {/* `createCount` et non `targetHorseCount` : la répartition porte sur
              toutes les entrées créées, répétitions comprises (cf.
              handleSubmitAppointment). Avec 3 chevaux répétés 4 fois, l'aperçu
              annonçait sinon « 3 rendez-vous … soit 180 € au total » alors que
              12 rendez-vous étaient créés. */}
          <AmountModeField
            mode={form.costMode}
            onChange={(costMode) => setForm((f) => ({ ...f, costMode }))}
            horseCount={createCount}
            amount={parseAmount(form.cost) ?? 0}
            noun="rendez-vous"
          />
          <DatePickerField
            label={t("Prochaine échéance (optionnel)")}
            value={form.nextDueDate}
            onChange={(nextDueDate) => setForm((f) => ({ ...f, nextDueDate }))}
          />
          {/* Raccourcis à partir de la date du rendez-vous : la prochaine
              échéance est le champ le plus souvent laissé vide, faute de
              vouloir chercher une date dans un calendrier. */}
          {form.date && nextDueShortcuts(form.type).length > 0 ? (
            <View className="-mt-1 flex-row flex-wrap items-center gap-2">
              <Text className="text-footnote text-muted">{t("Dans")}</Text>
              {nextDueShortcuts(form.type).map((shortcut) => {
                const target = applyNextDueShortcut(form.date!, shortcut);
                const selected = !!form.nextDueDate && isSameDate(form.nextDueDate, target);
                return (
                  <TouchableOpacity
                    key={shortcut.label}
                    onPress={() => setForm((f) => ({ ...f, nextDueDate: selected ? null : target }))}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={t("Prochaine échéance dans {label}", { label: shortcut.label })}
                    className={`rounded-full border px-3 py-2 ${
                      selected ? "border-primary bg-highlight" : "border-border bg-surface"
                    }`}
                  >
                    <Text className={`text-footnote font-semibold ${selected ? "text-primary" : "text-text"}`}>
                      {shortcut.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : null}
          {/* Le rappel de prochaine échéance est Premium (cf.
              scheduleNextDueReminder) : un compte gratuit qui remplit la date
              ne recevait rien, sans le savoir. */}
          {form.nextDueDate ? (
            isActiveOrTrialing ? (
              <Text className="-mt-1 text-footnote text-muted">{t("On te préviendra 3 jours avant cette échéance.")}</Text>
            ) : (
              <TouchableOpacity
                onPress={() => openPaywall("reminders", { feature: "next_due_reminder" })}
                accessibilityRole="button"
                className="-mt-1 flex-row items-center gap-1"
              >
                <MaterialCommunityIcons name="bell-ring-outline" size={16} color={themeColors.primary} />
                <Text className="flex-1 text-footnote font-semibold text-link">
                  {t("Date notée. Avec Premium, on te prévient 3 jours avant.")}
                </Text>
              </TouchableOpacity>
            )
          ) : null}
        </>
      ) : null}
      <Locked
        message={t("Reçois une notification avant ce rendez-vous")}
        placement="reminders"
        feature="appointment_reminder"
        unlocked={reminderUnlocked}
      >
        <Field label={t("Rappel")}>
          <ChipSelect
            options={Object.entries(REMINDER_META).map(([value, meta]) => ({
              value: value as ReminderOption,
              label: meta.label,
              icon: meta.icon,
            }))}
            value={form.reminder}
            onChange={(reminder) => setForm((f) => ({ ...f, reminder, autoReminder: null }))}
          />
          {reminderUnlocked && !isActiveOrTrialing ? (
            <Text className="text-footnote text-muted">
              {t("Rappel offert : un rappel à la fois en version gratuite, illimités avec Premium.")}
            </Text>
          ) : null}
        </Field>
      </Locked>
      {!editingApptId && form.type !== "concours" ? (
        <RecurrenceField value={form.recurrence} onChange={(recurrence) => setForm((f) => ({ ...f, recurrence }))} />
      ) : null}
      {form.type === "concours" ? (
        <>
          {targetHorseCount > 1 ? (
            <Text className="text-footnote text-muted">
              {t("Le dossard est propre à chaque cheval : renseigne-le ensuite concours par concours (Modifier).")}
            </Text>
          ) : (
            <Field label={t("Dossard (optionnel)")}>
              <TextInput
                className={INPUT}
                placeholder={t("Ex : 142")}
                value={form.dossard}
                onChangeText={(dossard) => setForm((f) => ({ ...f, dossard }))}
                keyboardType="number-pad"
              />
            </Field>
          )}
          {/* Les épreuves d'un concours EXISTANT se gèrent depuis sa carte (ajout,
              résultat, suppression : chacune est une ligne à part côté serveur).
              Les proposer ici les laissait modifiables alors que l'enregistrement
              ne les prend pas en compte — la modification disparaissait en silence. */}
          {editingApptId ? null : (
            <>
              <Locked message={t("Détaille chaque épreuve : horaires, résultats")} placement="competitions" feature="competition_detail">
                <View className="gap-2">
                  <Text className="text-footnote font-semibold uppercase tracking-wide text-muted">{t("Épreuves")}</Text>
                  {form.competitionEntries.map((entry) => (
                    <View key={entry.id} className="gap-2 rounded-card border border-border p-3">
                      <View className="flex-row items-center gap-2">
                        <TextInput
                          className={`${INPUT} flex-1`}
                          placeholder={t("Ex : Épreuve club 2 — 1m10")}
                          value={entry.name}
                          onChangeText={(name) => onUpdateEntry(entry.id, { name })}
                        />
                        <TouchableOpacity accessibilityRole="button" accessibilityLabel={t("Retirer cette épreuve")} onPress={() => onRemoveEntry(entry.id)} hitSlop={8} activeOpacity={0.7}>
                          <Text className="text-subhead text-muted">✕</Text>
                        </TouchableOpacity>
                      </View>
                      <ChipSelect
                        options={Object.entries(DISCIPLINE_META).map(([value, meta]) => ({
                          value: value as Discipline,
                          label: meta.label,
                          icon: meta.icon,
                        }))}
                        value={entry.discipline}
                        onChange={(discipline) => onUpdateEntry(entry.id, { discipline })}
                      />
                      <TextInput
                        className={INPUT}
                        placeholder={t("Heure de passage (facultatif, ex : 09h15)")}
                        value={entry.time}
                        onChangeText={(time) => onUpdateEntry(entry.id, { time })}
                      />
                    </View>
                  ))}
                  <TouchableOpacity accessibilityRole="button"
                    onPress={onAddEntry}
                    activeOpacity={0.8}
                    className="flex-row items-center justify-center gap-2 rounded-card border border-dashed border-border p-3"
                  >
                    <Text className="text-subhead font-semibold text-link">{t("＋ Ajouter une épreuve")}</Text>
                  </TouchableOpacity>
                </View>
              </Locked>
            </>
          )}
        </>
      ) : null}
      </FormDetails>
      {overLimit ? (
        <Text className="text-footnote text-danger">
          {t("{createCount} rendez-vous d'un coup, c'est trop (maximum {MAX_ENTRIES_PER_SUBMIT}) : chacun programme un rappel. Réduis la répétition ou le nombre de chevaux.", { createCount: createCount, MAX_ENTRIES_PER_SUBMIT: MAX_ENTRIES_PER_SUBMIT })}
        </Text>
      ) : null}
      {!overLimit && !missingHorseChoice && appointmentMissingHint(form) ? (
        <Text className="text-center text-footnote text-muted">{appointmentMissingHint(form)}</Text>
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
            label={
              submitting
                ? t("Un instant…")
                : editingApptId
                  ? t("Enregistrer")
                  : createCount > 1
                    ? t("Ajouter (×{createCount})", { createCount: createCount })
                    : t("Ajouter")
            }
            disabled={!form.title.trim() || !form.date || submitting || overLimit || missingHorseChoice}
            onPress={onSubmit}
          />
        </View>
      </View>
    </View>
  );
}
