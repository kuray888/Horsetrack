import { parseAmount } from "@/lib/parseAmount";
import { isDueCovered } from "@/agenda/upcoming";
import { markFormSaved } from "@/lib/formSession";
import { useRef, useState } from "react";
import { Alert } from "react-native";
import { hapticError } from "@/lib/haptics";
import {
  cancelReminder,
  computeReminderTrigger,
  pendingReminderCount,
  scheduleReminder,
  type ReminderOption,
} from "@/lib/notifications";
import { reminderBudgetWarning } from "@/lib/notificationBudget";
import { cancelEmailReminder, scheduleEmailReminder } from "@/lib/emailReminders";
import { NEVER_RECURRENCE, computeRecurrenceDates, type Recurrence } from "@/lib/recurrence";
import type { Horse } from "@/horses/store";
import {
  hiddenTargetsMessage,
  MAX_ENTRIES_PER_SUBMIT,
  needsExplicitHorseChoice,
  resolveTargetHorseIds,
  shouldOfferHorseChoice,
  targetsOutsideView,
} from "@/horses/selectableHorses";
import { amountsForHorses, type AmountMode } from "@/agenda/splitAmount";
import {
  useAgenda,
  type Appointment,
  type AppointmentType,
  type CompetitionEntry,
  type CompetitionLevel,
} from "@/agenda/store";
import { newDraftEntryId } from "@/agenda/meta";
import { cleanCompetitionEntry } from "@/agenda/competitionEntry";
import { appointmentReminderContent, nextDueReminderContent } from "@/agenda/reminderContent";
import { appointmentReminderUrl, nextDueReminderUrl } from "@/lib/notificationLinks";
import { track } from "@/lib/analytics";
import { HEALTH_APPOINTMENT_TYPES } from "@/lib/progress";
import { celebrateSave } from "@/today/saveRewardStore";
import { markPremiumActivated } from "@/subscription/trialLifecycle";
import { hasFreeReminderSlot } from "@/subscription/paywallLogic";
import { t, localDecimal } from "@/i18n";
import { canCreateAppointment, notAllowedMessage, roleOf } from "@/lib/permissions";

const emptyApptForm = {
  type: "veto" as AppointmentType,
  title: "",
  date: null as Date | null,
  time: "09h00",
  location: "",
  reminder: "1d" as ReminderOption,
  /** Rappel proposé, mis de côté pendant qu'il suit la date (soin noté, cf.
   * formDefaults.recordedCareForm) ; null dès qu'il est choisi à la main. */
  autoReminder: null as ReminderOption | null,
  dossard: "",
  competitionEntries: [] as CompetitionEntry[],
  /** Concours uniquement : national (défaut) ou international. */
  competitionLevel: "national" as CompetitionLevel,
  /** Concours international uniquement : dernier jour (souvent 4 à 5 jours
   * de concours). Null = un seul jour. Ignoré hors international. */
  endDate: null as Date | null,
  professional: "",
  cost: "",
  nextDueDate: null as Date | null,
  // Récurrence partagée avec les séances (cf. src/lib/recurrence.ts) :
  // occurrences indépendantes, aucune notion de "série" côté modèle. Ignorée
  // en édition, et masquée/forcée à "never" pour un concours (cf.
  // handleSubmitAppointment) — cf. AppointmentForm.tsx pour l'UI.
  recurrence: NEVER_RECURRENCE as Recurrence,
  /** Chevaux visés par la création, quand l'écran propose le choix (cf.
   * `selectableHorses` passé au hook, et HorseMultiSelect côté UI). Un
   * tableau VIDE signifie « aucun choix explicite » — donc le cheval actif,
   * exactement comme avant : tous les écrans qui n'affichent pas le
   * sélecteur gardent ainsi leur comportement d'origine sans rien changer
   * chez eux (cf. resolveTargetHorseIds). Ignoré en édition : on ne
   * réaffecte jamais un rendez-vous existant à un autre cheval, chaque
   * entrée créée est une copie indépendante (même principe que la
   * récurrence ci-dessus). */
  horseIds: [] as string[],
  /** Comment lire `cost` quand plusieurs chevaux sont visés — même choix que
   * pour une dépense (cf. AmountModeField). Sans effet sur un seul cheval. */
  costMode: "per-horse" as AmountMode,
};

export type AppointmentFormValue = typeof emptyApptForm;

type AgendaActions = ReturnType<typeof useAgenda>;

/** État + logique du formulaire de rendez-vous (création/édition) d'AgendaScreen
 * — extrait tel quel, aucun changement de comportement (cf. plan Phase 3
 * Étape 1). `onEditStart` reproduit l'effet de bord que `startEditAppt`
 * faisait déjà (fermer la carte dépliée avant d'ouvrir le formulaire). */
export function useAppointmentForm({
  horse,
  selectableHorses = [],
  defaultHorseIds,
  visibleHorseIds,
  appointments,
  addAppointment,
  updateAppointment,
  isActiveOrTrialing,
  setNotifPermission,
  onEditStart,
}: {
  horse: Horse | null;
  /** Chevaux proposables à la création, quand l'écran veut offrir le choix
   * « pour quel(s) cheval(aux) ? » (cf. useSelectableHorses). Laissé vide par
   * les écrans déjà cadrés sur un seul cheval — fiche cheval, santé d'un
   * cheval — où proposer d'en viser un autre n'aurait aucun sens. */
  selectableHorses?: Horse[];
  /** Chevaux visés tant que l'utilisateur n'a rien coché. Omis : le cheval
   * `horse`, comme avant. Le Planning y passe un tableau VIDE quand sa puce
   * « Tous » est posée — cette vue ne désigne aucun cheval, la sélection y
   * est donc explicite (cf. resolveTargetHorseIds). */
  defaultHorseIds?: string[];
  /** Chevaux que la liste de l'écran AFFICHE. Sert uniquement à savoir si une
   * entrée créée sera visible (cf. targetsOutsideView) ; omis, vaut la cible
   * par défaut, ce qui reste exact pour tout écran cadré sur un cheval. */
  visibleHorseIds?: string[];
  appointments: Appointment[];
  addAppointment: AgendaActions["addAppointment"];
  updateAppointment: AgendaActions["updateAppointment"];
  isActiveOrTrialing: boolean;
  setNotifPermission: (value: boolean | null | ((prev: boolean | null) => boolean | null)) => void;
  onEditStart: () => void;
}) {
  // Rappel par défaut "aucun" quand le champ est verrouillé (cf.
  // AppointmentForm.tsx, <Locked>) : handleSubmitAppointment force de toute
  // façon "none" à la soumission (cf. plus bas) — afficher "1 jour avant"
  // pré-sélectionné sous le cadenas laissait croire qu'un rappel serait
  // programmé, cf. audit pré-publication. Un compte gratuit a droit à un
  // rappel actif (cf. hasFreeReminderSlot) : tant qu'il est libre, le champ
  // est ouvert et pré-rempli comme en Premium.
  function initialApptForm(): AppointmentFormValue {
    const unlocked = isActiveOrTrialing || hasFreeReminderSlot(appointments, null);
    return { ...emptyApptForm, reminder: unlocked ? "1d" : "none" };
  }

  const [showApptForm, setShowApptForm] = useState(false);
  const [apptForm, setApptForm] = useState<AppointmentFormValue>(initialApptForm);
  const [submittingAppt, setSubmittingAppt] = useState(false);
  // Verrou immédiat : l'état ci-dessus n'est relu qu'au rendu suivant, un
  // double toucher très rapide pouvait créer le rendez-vous deux fois.
  const submitLock = useRef(false);
  // Non-null pendant l'édition d'un rendez-vous existant (cf. startEditAppt) —
  // réutilise le même formulaire/état que la création (apptForm), distingue
  // juste l'action à effectuer à la soumission (cf. handleSubmitAppointment).
  const [editingApptId, setEditingApptId] = useState<string | null>(null);
  /** Rappel utilisable pour le rendez-vous en cours : toujours en Premium, et
   * en gratuit tant que le rappel offert est libre (ou déjà porté par CE
   * rendez-vous, en modification). */
  const reminderUnlocked = isActiveOrTrialing || hasFreeReminderSlot(appointments, editingApptId);

  function startEditAppt(appt: Appointment) {
    setEditingApptId(appt.id);
    setApptForm({
      type: appt.type,
      title: appt.title,
      date: appt.date,
      time: appt.time,
      location: appt.location,
      reminder: appt.reminder,
      autoReminder: null,
      dossard: appt.dossard ?? "",
      competitionEntries: appt.competitionEntries,
      competitionLevel: appt.competitionLevel ?? "national",
      endDate: appt.endDate,
      professional: appt.professional ?? "",
      cost: appt.cost !== null ? localDecimal(String(appt.cost)) : "",
      nextDueDate: appt.nextDueDate,
      recurrence: NEVER_RECURRENCE,
      horseIds: [],
      costMode: "per-horse",
    });
    onEditStart();
    setShowApptForm(true);
  }

  function cancelApptForm() {
    setShowApptForm(false);
    setEditingApptId(null);
    setApptForm(initialApptForm());
  }

  /** Programme le rappel (push + email) pour la date/heure/option courantes du
   * formulaire — factorisé entre création et édition (cf. handleSubmitAppointment)
   * : éditer un rendez-vous reprogramme son rappel exactement comme à la
   * création, l'ancien étant annulé juste avant côté appelant.
   *
   * `horseName` ouvre le corps de la notification depuis le 2026-09-19 : un
   * même rendez-vous créé pour plusieurs chevaux produit autant de rappels à
   * la même minute, et sans le nom ils étaient strictement indiscernables
   * (le titre ne porte que l'intitulé saisi, ex. « Rappel : Vaccin »). Ajouté
   * inconditionnellement plutôt que seulement en multi-chevaux : deux
   * formats de notification selon l'état du compte au moment de la
   * programmation coûteraient plus cher à comprendre que ce mot en tête. */
  async function scheduleApptReminder(
    title: string,
    date: Date,
    time: string,
    location: string,
    reminder: ReminderOption,
    horseName: string | null,
    horseId: string | null
  ): Promise<{ reminderNotificationId: string | null; emailReminderId: string | null }> {
    const trigger = computeReminderTrigger(date, time, reminder);
    const content = appointmentReminderContent(title, date, time, location, horseName);
    if (!trigger) return { reminderNotificationId: null, emailReminderId: null };
    // L'échec de programmation du rappel (permission révoquée, erreur OS) ne
    // doit jamais empêcher l'ajout/l'édition du rendez-vous lui-même. Push et
    // e-mail sont indépendants : lancés ensemble plutôt qu'à la suite, ce qui
    // divise à peu près par deux le temps d'une création pour plusieurs chevaux
    // (un appel réseau par entrée).
    const pushPromise = scheduleReminder(
      content.title,
      content.body,
      trigger,
      appointmentReminderUrl(apptForm.type, horseId)
    ).catch(() => null);
    // Le rappel offert en gratuit est une notification seulement : l'e-mail
    // reste Premium (l'API le refuse de toute façon, cf. /api/email-reminders).
    const [reminderNotificationId, emailReminderId] = await Promise.all([
      pushPromise,
      isActiveOrTrialing ? scheduleEmailReminder(trigger, content.title, content.body) : Promise.resolve(null),
    ]);
    setNotifPermission((prev) => (!reminderNotificationId ? false : prev));
    return { reminderNotificationId, emailReminderId };
  }

  /** Rappel de la prochaine échéance de soin (ex: prochain vaccin) — 3 jours
   * avant à 9h, fixe et non configurable (cf. principe "reste simple" du
   * suivi santé). Fonctionnalité Premium comme le rappel de rendez-vous
   * ci-dessus, mais la date elle-même reste saisissable/affichée en gratuit :
   * seule la notification automatique est une valeur ajoutée Premium. */
  async function scheduleNextDueReminder(
    apptType: AppointmentType,
    title: string,
    nextDueDate: Date,
    horseName: string | null,
    horseId: string | null
  ): Promise<string | null> {
    if (!isActiveOrTrialing) return null;
    const content = nextDueReminderContent(apptType, title, nextDueDate, horseName);
    if (!content.trigger) return null;
    try {
      return await scheduleReminder(content.title, content.body, content.trigger, nextDueReminderUrl(horseId));
    } catch {
      return null;
    }
  }

  /** `Alert.alert` en version attendue : résout `true` si l'utilisateur
 * confirme, `false` s'il annule ou ferme. Sans ça, impossible de demander un
 * arbitrage au milieu d'une soumission asynchrone sans découper le flux en
 * deux fonctions qui se rappellent l'une l'autre. */
function confirmAsync(title: string, message: string, confirmLabel: string): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: t("Annuler"), style: "cancel", onPress: () => resolve(false) },
      { text: confirmLabel, onPress: () => resolve(true) },
    ]);
  });
}

/** Nom à afficher dans un rappel pour un cheval donné. Cherche d'abord
   * parmi les chevaux proposables (cas multi-chevaux), puis le cheval actif.
   * `null` si introuvable — le corps du rappel repart alors sans nom, comme
   * avant l'ajout de ce champ, plutôt que d'afficher un identifiant. */
  function horseNameFor(horseId: string | null): string | null {
    if (!horseId) return null;
    if (horse?.id === horseId) return horse.name;
    return selectableHorses.find((h) => h.id === horseId)?.name ?? null;
  }

  async function handleSubmitAppointment() {
    const date = apptForm.date;
    if (!apptForm.title.trim() || !date || !horse || submittingAppt || submitLock.current) return;
    // Filet de sécurité : la base refuserait ce rendez-vous (cf. lib/permissions.ts).
    if (!editingApptId && !canCreateAppointment(roleOf(horse?.sharedRole, horse?.sharedFullAccess), apptForm.type)) {
      hapticError();
      Alert.alert(t("Ajout impossible"), notAllowedMessage());
      return;
    }
    submitLock.current = true;
    setSubmittingAppt(true);

    const title = apptForm.title.trim();
    const time = apptForm.time.trim();
    const location = apptForm.location.trim();
    // Les rappels programmés (push + email) sont Premium, hors rappel offert
    // (cf. champ "Rappel" verrouillé dans le formulaire) — sans ce clamp, un
    // compte gratuit soumettrait quand même la valeur par défaut ("1d").
    const reminder: ReminderOption = reminderUnlocked ? apptForm.reminder : "none";
    const isConcours = apptForm.type === "concours";
    const professional = apptForm.professional.trim() || null;
    const parsedCost = parseAmount(apptForm.cost);
    const cost = parsedCost !== null && parsedCost > 0 ? parsedCost : null;
    const nextDueDate = apptForm.nextDueDate;
    // Niveau et date de fin ne concernent que les concours ; une fin antérieure
    // (ou égale) au premier jour n'a pas de sens et vaut « un seul jour ».
    const competitionLevel: CompetitionLevel | null = isConcours ? apptForm.competitionLevel : null;
    const endDate =
      isConcours && apptForm.competitionLevel === "international" && apptForm.endDate && apptForm.endDate > date
        ? apptForm.endDate
        : null;
    let hiddenNames: string[] = [];
    // Récompense après saisie (cf. today/saveReward.ts) : un soin créé.
    let rewardHorseId: string | null = null;

    try {
      const editing = editingApptId ? appointments.find((a) => a.id === editingApptId) : null;
      if (editing) {
        // Annule les anciens rappels avant d'en reprogrammer de nouveaux —
        // sinon un changement de date laisserait le rappel se déclencher à
        // l'ancienne heure EN PLUS du nouveau (cf. deleteAppointment, même
        // paire d'appels).
        cancelReminder(editing.reminderNotificationId);
        cancelEmailReminder(editing.emailReminderId);
        cancelReminder(editing.nextDueNotificationId);
        const editingHorseName = horseNameFor(editing.horseId);
        const { reminderNotificationId, emailReminderId } = await scheduleApptReminder(
          title,
          date,
          time,
          location,
          reminder,
          editingHorseName,
          editing.horseId
        );
        const nextDueNotificationId = nextDueDate
          ? await scheduleNextDueReminder(apptForm.type, title, nextDueDate, editingHorseName, editing.horseId)
          : null;
        updateAppointment(editing.id, {
          type: apptForm.type,
          title,
          date,
          time,
          location,
          reminder,
          reminderNotificationId,
          emailReminderId,
          dossard: isConcours ? apptForm.dossard.trim() || null : null,
          competitionLevel,
          endDate,
          professional,
          cost,
          nextDueDate,
          nextDueNotificationId,
        });
      } else {
        // La récurrence est masquée pour un concours côté UI (cf.
        // AppointmentForm.tsx) ; on l'ignore aussi ici par sécurité si le
        // formulaire gardait une valeur "custom" d'un type précédent avant
        // que l'utilisateur ne bascule sur "concours".
        const recurrence: Recurrence = isConcours ? NEVER_RECURRENCE : apptForm.recurrence;
        const occurrenceDates = computeRecurrenceDates(date, recurrence);
        // Deux boucles imbriquées, chevaux × dates : le même rendez-vous
        // répété dans le temps ET étalé sur plusieurs chevaux. Chaque tour
        // produit une entrée COMPLÈTE et INDÉPENDANTE — il n'existe aucun
        // identifiant de série côté modèle (cf. commentaire du champ
        // `recurrence` plus haut), et la décision produit du 2026-09-19 est
        // de garder cet invariant : modifier ou supprimer une entrée ne
        // touche qu'elle, l'utilisateur désignant le cheval voulu via la
        // pastille de nom du Planning (cf. vue « Tous les chevaux »).
        const fallbackIds = defaultHorseIds ?? [horse.id];
        // Un concours se crée pour plusieurs chevaux comme les autres types
        // (une écurie s'engage souvent en bloc). Les épreuves sont recopiées
        // avec de NOUVEAUX identifiants à chaque copie (cf. addAppointment) :
        // elles vivent dans leur propre table serveur, clé = leur id.
        const targetHorseIds = shouldOfferHorseChoice(selectableHorses, fallbackIds)
          ? resolveTargetHorseIds(apptForm.horseIds, selectableHorses, fallbackIds)
          : fallbackIds;
        // Ceinture du bouton désactivé (cf. AppointmentForm) : en vue « Tous »,
        // aucun cheval n'est visé tant que rien n'est coché, et créer sur le
        // seul cheval actif serait précisément le raccourci qu'on refuse.
        if (needsExplicitHorseChoice(apptForm.horseIds, selectableHorses, fallbackIds)) {
          Alert.alert(t("Pour quel cheval ?"), t("Choisis au moins un cheval avant d'enregistrer ce rendez-vous."));
          return;
        }
        // Le dossard est propre à chaque cheval : le recopier sur toutes les
        // copies attribuerait le même numéro à tous. Il n'est donc gardé que
        // pour un seul cheval ; sinon chacun le renseigne via « Modifier ».
        const dossard = isConcours && targetHorseIds.length === 1 ? apptForm.dossard.trim() || null : null;
        // Garde-fou du plafond (le formulaire désactive déjà le bouton, cf.
        // AppointmentForm) : une notification locale ET un e-mail par entrée.
        if (targetHorseIds.length * occurrenceDates.length > MAX_ENTRIES_PER_SUBMIT) {
          Alert.alert(
            t("Trop de rendez-vous d'un coup"),
            t("Une création est limitée à {MAX_ENTRIES_PER_SUBMIT} rendez-vous (chevaux × répétitions). Réduis la répétition ou le nombre de chevaux.", { MAX_ENTRIES_PER_SUBMIT: MAX_ENTRIES_PER_SUBMIT })
          );
          return;
        }
        // iOS ne garde que 64 rappels locaux en attente et jette les autres
        // sans rien dire (cf. lib/notificationBudget.ts) : on le dit AVANT de
        // créer, seul moment où l'utilisateur peut encore réduire la
        // répétition. Demande confirmation plutôt que de refuser : le
        // rendez-vous lui-même sera bien enregistré, seuls des rappels
        // risquent de manquer, et c'est son arbitrage — pas le nôtre.
        if (reminder !== "none") {
          // Une notification par entrée, plus une par prochaine échéance de
          // soin (programmée sur la première occurrence de chaque cheval).
          const remindersToSchedule =
            targetHorseIds.length * occurrenceDates.length + (nextDueDate ? targetHorseIds.length : 0);
          const warning = reminderBudgetWarning(await pendingReminderCount(), remindersToSchedule);
          if (warning && !(await confirmAsync(t("Beaucoup de rappels programmés"), warning, t("Créer quand même")))) {
            return;
          }
        }
        // Coût : le même montant pour chaque entrée créée, ou un montant global
        // à répartir entre elles au centime près (cf. splitAmount) — même choix
        // que pour une dépense. La répartition porte sur TOUTES les entrées
        // (chevaux × occurrences), pas sur les seuls chevaux : « 180 € à
        // répartir » sur 3 chevaux répétés 4 fois doit rester 180 € au total,
        // pas 720 €. En mode « par cheval », chaque entrée garde le montant
        // saisi, comme avant. Doit rester le MÊME calcul que l'aperçu du
        // formulaire (cf. AmountModeField dans AppointmentForm.tsx).
        const costs = cost === null ? [] : amountsForHorses(cost, targetHorseIds.length * occurrenceDates.length, apptForm.costMode);
        for (let horseIndex = 0; horseIndex < targetHorseIds.length; horseIndex++) {
          const targetHorseId = targetHorseIds[horseIndex];
          const targetHorseName = horseNameFor(targetHorseId);
          // Échéance d'un rendez-vous précédent du même type désormais
          // couverte (cf. agenda/upcoming.ts isDueCovered) : sa notification
          // « à prévoir » n'a plus lieu d'être.
          for (const old of appointments) {
            if (old.nextDueNotificationId && isDueCovered(old, [{ id: "__new__", horseId: targetHorseId, type: apptForm.type, date }])) {
              cancelReminder(old.nextDueNotificationId);
            }
          }
          for (let i = 0; i < occurrenceDates.length; i++) {
            const occurrenceDate = occurrenceDates[i];
            // Rappel offert : une seule place, donc sur la première entrée
            // seulement (répétition ou plusieurs chevaux).
            const entryReminder: ReminderOption =
              !isActiveOrTrialing && (horseIndex > 0 || i > 0) ? "none" : reminder;
            const horseCost = cost === null ? null : (costs[horseIndex * occurrenceDates.length + i] ?? cost);
            const { reminderNotificationId, emailReminderId } = await scheduleApptReminder(
              title,
              occurrenceDate,
              time,
              location,
              entryReminder,
              targetHorseName,
              targetHorseId
            );
            // La prochaine échéance de soin ne s'applique qu'à la première
            // occurrence — la dupliquer sur chaque semaine répétée n'aurait pas
            // de sens (et programmerait le même rappel plusieurs fois). Elle
            // vaut en revanche pour CHAQUE cheval : le prochain vaccin de l'un
            // ne dit rien de celui de l'autre.
            const occurrenceNextDueDate = i === 0 ? nextDueDate : null;
            const nextDueNotificationId = occurrenceNextDueDate
              ? await scheduleNextDueReminder(apptForm.type, title, occurrenceNextDueDate, targetHorseName, targetHorseId)
              : null;
            addAppointment({
              horseId: targetHorseId,
              type: apptForm.type,
              title,
              date: occurrenceDate,
              time,
              location,
              notes: "",
              reminder: entryReminder,
              reminderNotificationId,
              emailReminderId,
              professional,
              cost: horseCost,
              nextDueDate: occurrenceNextDueDate,
              nextDueNotificationId,
              // Checklist : laissée au store, qui recopie la checklist type des
              // concours (cf. addAppointment) — chaque copie a la sienne.
              dossard,
              competitionLevel,
              endDate,
              // Plusieurs épreuves par concours est Premium (cf. section "Épreuves"
              // verrouillée dans le formulaire, et competition_entries_insert_shared
              // côté rls.sql) — sans ce clamp, un compte gratuit créerait des
              // entrées localement qu'un push cloud rejetterait ensuite, désynchro-
              // nisant l'app du serveur.
              competitionEntries:
                isConcours && isActiveOrTrialing
                  ? // Le nom suffit : une épreuve sans heure était jusqu'ici jetée
                    // sans un mot (cf. agenda/competitionEntry.ts).
                    apptForm.competitionEntries.flatMap((e) => cleanCompetitionEntry(e) ?? [])
                  : [],
            });
          }
        }
        if (HEALTH_APPOINTMENT_TYPES.has(apptForm.type)) rewardHorseId = targetHorseIds[0] ?? null;
        // Un rendez-vous créé pour un cheval que la liste de cet écran
        // n'affiche pas semblerait perdu : on le dit (cf. hiddenTargetsMessage).
        hiddenNames = targetsOutsideView(targetHorseIds, visibleHorseIds ?? fallbackIds).map(
          (id) => horseNameFor(id) ?? t("un autre cheval")
        );
      }
      // Activation Premium (cf. subscription/trialLifecycle.ts) + analytics.
      if (reminder !== "none") {
        track("reminder_created", { type: apptForm.type, reminder });
        markPremiumActivated();
      }
      if (isConcours && isActiveOrTrialing && apptForm.competitionEntries.some((e) => e.name.trim())) {
        track("competition_detailed", { entries: apptForm.competitionEntries.length });
        markPremiumActivated();
      }
      markFormSaved();
      cancelApptForm();
    } finally {
      submitLock.current = false;
      setSubmittingAppt(false);
    }
    if (hiddenNames.length > 0) Alert.alert(t("Rendez-vous enregistré"), hiddenTargetsMessage(hiddenNames));
    else if (rewardHorseId) celebrateSave("care", rewardHorseId);
  }

  function addApptFormEntry() {
    setApptForm((f) => ({
      ...f,
      competitionEntries: [
        ...f.competitionEntries,
        { id: newDraftEntryId(), name: "", discipline: "SHOW_JUMPING", time: "", result: null },
      ],
    }));
  }

  function updateApptFormEntry(id: string, patch: Partial<CompetitionEntry>) {
    setApptForm((f) => ({
      ...f,
      competitionEntries: f.competitionEntries.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    }));
  }

  function removeApptFormEntry(id: string) {
    setApptForm((f) => ({ ...f, competitionEntries: f.competitionEntries.filter((e) => e.id !== id) }));
  }

  return {
    showApptForm,
    setShowApptForm,
    apptForm,
    setApptForm,
    submittingAppt,
    editingApptId,
    reminderUnlocked,
    startEditAppt,
    cancelApptForm,
    handleSubmitAppointment,
    addApptFormEntry,
    updateApptFormEntry,
    removeApptFormEntry,
  };
}
