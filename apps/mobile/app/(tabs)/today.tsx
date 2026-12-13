import { useEffect, useMemo, useState } from "react";
import { TabTip } from "@/onboarding/components/TabTip";
import { WelcomeTour } from "@/onboarding/components/WelcomeTour";
import { shouldShowTabTip } from "@/onboarding/tabTips";
import { useTabTipsState } from "@/onboarding/tabTipsStore";
import { preloadPaywallOffer } from "@/subscription/paywall";
import { refreshNearGoalNudge } from "@/progress/nearGoalNudge";
import { seasonRosette } from "@/progress/seasonRosette";
import { rosetteTierOf } from "@/progress/rosetteText";
import { weekKey } from "@/today/weekNeeds";
import { computeMilestones, nextMilestone, remainingFor } from "@/horses/milestones";
import { sheetKind } from "@/lib/formSession";
import { recordedCareForm, withAppointmentType } from "@/agenda/formDefaults";
import { AppState, RefreshControl } from "react-native";
import { router } from "expo-router";
import {
  getNotificationPermissionState,
  scheduleWeeklySummary,
  scheduleComebackReminders,
  scheduleMonthlyReportReminder,
  scheduleWrappedReminder,
  scheduleRugReminders,
  scheduleMorningCheckIn,
  type NotificationPermissionState,
} from "@/lib/notifications";
import { FadeInView } from "@/components/FadeInView";
import { WeatherForecastStrip } from "@/components/WeatherForecastStrip";
import { rugReminders } from "@/weather/rugReminder";
import { useRugRemindersEnabled } from "@/weather/rugReminderStore";
import { useMorningCheckInEnabled } from "@/today/morningCheckInStore";
import { useWeather } from "@/weather/store";
import { feedbackCardDue, homeHelpCards } from "@/today/homeHelpCards";
import { useProgramBlocks } from "@/coach/programHistoryStore";
import { HomeHeroCard, useHomeHero } from "@/today/components/HomeHeroCard";
import { activeBlock, finishedUnseenBlock } from "@/coach/programHistory";
import { blockProgress, blockWeeksView } from "@/coach/programBlock";
import { BlockSummaryCard } from "@/coach/components/BlockSummaryCard";
import { useFeedbackCardState } from "@/today/feedbackStore";
import { FeedbackCard } from "@/today/components/FeedbackCard";
import { sessionWeatherWarning } from "@/weather/sessionWeather";
import { Screen } from "@/components/Screen";
import { useRiderProfile } from "@/rider/store";
import { useScrollToOnOpen } from "@/components/useScrollToOnOpen";
import { FormSheet } from "@/components/FormSheet";
import { SessionFormCard } from "@/planning/components/SessionFormCard";
import { requestedSessionForm } from "@/planning/sessionForm";
import { useSessionForm } from "@/sessions/useSessionForm";
import { t } from "@/i18n";
import { PickerOverlaySlot } from "@/components/PickerOverlay";
import { useThemeColors } from "@/theme/ThemeProvider";
import { useHorses } from "@/horses/store";
import { useSessions } from "@/sessions/store";
import { SessionDonePrompt, useSessionDonePrompt } from "@/sessions/useSessionDonePrompt";
import { ACTIVITY_META, useAgenda, type Appointment, type ExpenseCategory } from "@/agenda/store";
import { suggestedAppointmentFor as findSuggestedAppointment } from "@/agenda/meta";
import { useSubscription } from "@/subscription/store";
import { HorseSwitcher } from "@/horses/components/HorseSwitcher";
import { usePendingSyncCount, useRejectedWriteCount, useWriteConflictCount } from "@/lib/useSyncQueue";
import { QuickAddSheet, type QuickAddOption } from "@/components/QuickAddSheet";
import { RemindersUpsellCard } from "@/subscription/RemindersUpsellCard";
import { ReferralNudgeCard } from "@/components/ReferralNudgeCard";
import { PremiumNudge } from "@/subscription/PremiumNudge";
import { MonthlyRecapCard } from "@/components/EngagementCards";
import { TrialRecapCard } from "@/subscription/TrialRecapCard";
import { MemoryCard } from "@/agenda/components/MemoryCard";
import { BillingIssueBanner } from "@/subscription/BillingIssueBanner";
import { SCAN_ENABLED } from "@/lib/features";
import { weekHighlight } from "@/lib/weeklySummaryLogic";
import { useHorseRights } from "@/horses/useHorseRights";
import { useCloudRefresh } from "@/lib/cloudRefresh";
import { useAppointmentForm } from "@/agenda/hooks/useAppointmentForm";
import { AppointmentForm } from "@/agenda/components/AppointmentForm";
import { useExpenseForm } from "@/agenda/hooks/useExpenseForm";
import { useScanFlow } from "@/scan/useScanFlow";
import { ExpenseForm } from "@/agenda/components/ExpenseForm";
import { useJournalForm } from "@/agenda/hooks/useJournalForm";
import { JournalForm } from "@/agenda/components/JournalForm";
import { lazyTab } from "@/components/LazyTab";
import { WinbackCard } from "@/subscription/WinbackCard";
import { computeYearReview, featuredReviewFor, hasYearReview } from "@/review/yearReview";
import { wrappedSeasonYear } from "@/review/wrappedReminderLogic";
import { useHorseDetails } from "@/extras/store";
import { isPartnerDay } from "@/extras/model";
import { useTodayOverview } from "@/today/useTodayOverview";
import { CoachCard } from "@/coach/components/CoachCard";
import { ProgramHeroCard } from "@/coach/components/ProgramHeroCard";
import { CheckInCard } from "@/today/components/CheckInCard";
import { TodoCard } from "@/todos/components/TodoCard";
import { useTodos } from "@/todos/todosStore";
import { TodayHeader } from "@/today/components/TodayHeader";
import { HomeDashboard } from "@/today/components/HomeDashboard";
import { EngagementSlotProvider } from "@/today/EngagementSlot";
import { SyncStatusBanners } from "@/today/components/SyncStatusBanners";
import { TodaySection } from "@/today/components/TodaySection";
import {
  AlertsCard,
  DailyTipCard,
  NotificationPrompt,
  UpcomingCard,
  WeatherWarningBanner,
  YearReviewBanner,
} from "@/today/components/TodayCards";

/**
 * Accueil. Découpé en octobre 2026 sans changement de comportement : calculs
 * dans today/useTodayOverview.ts, textes dans today/todayFormat.ts (testés),
 * blocs dans today/components/. Cet écran garde l'ordre des blocs, l'état
 * des notifications et les formulaires d'ajout rapide.
 */

function TodayScreen() {
  const colors = useThemeColors();
  const { horses, selectedHorse } = useHorses();
  const { sessions } = useSessions();
  // Cocher une séance propose d'en dire un mot (cf. useSessionDonePrompt) —
  // le journal se remplit là où la séance se termine, au lieu d'attendre
  // qu'on pense à ouvrir un autre onglet.
  const { toggleSessionDone, prompted, dismissPrompt } = useSessionDonePrompt();
  const {
    appointments,
    journal,
    saveFailed,
    addAppointment,
    updateAppointment,
    addExpense,
    updateExpense,
    addDocument,
    linkExpenseDocument,
    addJournalEntry,
    updateJournalEntry,
  } = useAgenda();
  const subscription = useSubscription();
  const { isActiveOrTrialing } = subscription;
  // Compte gratuit : l'offre se charge en arrière-plan quelques secondes
  // après l'arrivée (sans gêner le démarrage), pour qu'un paywall ouvert
  // ensuite affiche ses prix tout de suite.
  useEffect(() => {
    if (isActiveOrTrialing) return;
    const timer = setTimeout(preloadPaywallOffer, 4000);
    return () => clearTimeout(timer);
  }, [isActiveOrTrialing]);
  const { riderProfile } = useRiderProfile();
  // Écritures cloud en attente d'un retour du réseau (cf. lib/syncQueue.ts).
  const pendingSync = usePendingSyncCount();
  const rejectedSync = useRejectedWriteCount();
  const conflictSync = useWriteConflictCount();
  /** Permission de notification refusée : les rappels sont enregistrés mais
   * ne s'afficheront jamais. Cette bannière vivait dans l'écran Agenda,
   * supprimé — sans elle, plus rien ne signalait que des rappels programmés
   * ne sonneraient pas.
   *
   * `getNotificationStatus` LIT l'état sans le demander, contrairement à
   * l'ancien écran qui appelait `ensureNotificationPermission` au montage :
   * l'Accueil étant le premier écran de l'app, cela aurait déclenché la
   * demande système dès le lancement. La demande ne part que sur appui du
   * bouton « Activer ». */
  const [notifPermission, setNotifPermission] = useState<boolean | null>(null);
  // Ouvert par « Soin » : le formulaire le dit (pas « Rendez-vous »).
  const [careMode, setCareMode] = useState(false);
  // Distingue « jamais demandé » (on peut encore afficher la demande système,
  // avec sa raison) de « refusé » (seuls les réglages du téléphone y peuvent
  // quelque chose) — cf. la carte plus bas.
  const [notifState, setNotifState] = useState<NotificationPermissionState | null>(null);
  useEffect(() => {
    getNotificationPermissionState()
      .then((state) => {
        setNotifState(state);
        setNotifPermission(state === "granted");
      })
      .catch(() => setNotifPermission(null));
  }, []);
  // Un rappel créé peut avoir déclenché (et essuyé) la demande système :
  // relire l'état pour que la carte propose directement les réglages plutôt
  // qu'un bouton « Activer » devenu sans effet.
  useEffect(() => {
    if (notifPermission !== false) return;
    getNotificationPermissionState()
      .then(setNotifState)
      .catch(() => {});
  }, [notifPermission]);
  const horse = selectedHorse;

  // Pas un `new Date()` à chaque render (cf. audit perf du 2026-09-09 : il
  // casserait toute mémoïsation en aval), mais pas figé au montage non plus :
  // une séance notée « aujourd'hui » après l'ouverture de l'Accueil tombait
  // après ce « maintenant » et comptait comme à venir (« Bouger 0 jour »,
  // badge non avancé, vu en recette le 2026-12-04). Rafraîchi quand les
  // données changent et au retour au premier plan.
  const [foregroundTick, setForegroundTick] = useState(0);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") setForegroundTick((n) => n + 1);
    });
    return () => sub.remove();
  }, []);
  // Les dépendances ne sont pas lues : ce sont les moments où « maintenant »
  // doit être relu.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const today = useMemo(() => new Date(), [sessions, appointments, journal, foregroundTick]);

  // Tirer pour rafraîchir : relit le serveur (rendez-vous ajoutés par la
  // demi-pension, modifications faites sur un autre appareil).
  const { refresh: refreshFromCloud } = useCloudRefresh();
  const [pullRefreshing, setPullRefreshing] = useState(false);
  async function onPullRefresh() {
    setPullRefreshing(true);
    await refreshFromCloud();
    setPullRefreshing(false);
  }
  const {
    horseSessions,
    horseAppointments,
    weekSessions,
    streak,
    streakJokers,
    todayEvents,
    laterEvents,
    nextEvent,
    alerts,
  } = useTodayOverview({ horse: horse ?? null, horses, sessions, appointments, journal, today });
  const reviewYear = useMemo(
    () => (horse ? featuredReviewFor({ horseId: horse.id, sessions, appointments, journal }, today) : null),
    [horse, sessions, appointments, journal, today]
  );
  // Jour de la demi-pension (cf. horse/[id]/demi-pension.tsx).
  const partnership = useHorseDetails(horse?.id)?.partnership ?? null;
  const partnerToday = partnership && isPartnerDay(partnership, today) ? partnership.riderName.trim() : null;

  // Météo de la prochaine séance : les prévisions étaient déjà là (bandeau
  // plus bas) et les séances aussi, mais il fallait faire le rapprochement
  // soi-même. Toutes les séances du cheval affiché, pas seulement celles du
  // jour — l'intérêt est justement d'anticiper (cf. weather/sessionWeather.ts).
  const { forecast, hours: weatherHours, canEnable: weatherCanEnable } = useWeather();
  const rugRemindersOn = useRugRemindersEnabled();
  const weatherWarning = useMemo(
    () => sessionWeatherWarning(horseSessions, forecast, today),
    [horseSessions, forecast, today]
  );
  const tabTips = useTabTipsState();
  const feedbackState = useFeedbackCardState();
  const programBlocks = useProgramBlocks();
  // Le gros bouton : la séance d'aujourd'hui (today/homeHero.ts), sinon la carte du coach.
  const homeHeroData = useHomeHero(horse ?? null, horseSessions, today);
  // Programme en cours : « Ton programme » remplace le gros bouton, la séance
  // prévue aujourd'hui reste donc dans « Aujourd'hui » (avec « C'est fait »).
  const runningBlock = horse ? activeBlock(programBlocks, horse.id, today) : null;
  const heroSessionId = runningBlock ? null : (homeHeroData.hero?.sessionId ?? null);
  const todayRest = useMemo(
    () => todayEvents.filter((e) => !(e.kind === "session" && e.session.id === heroSessionId)),
    [todayEvents, heroSessionId]
  );
  const finishedBlock = horse && !horse.sharedRole ? finishedUnseenBlock(programBlocks, horse.id, today) : null;
  const helpCards = homeHelpCards({
    tabTip: shouldShowTabTip(tabTips, "today"),
    notificationPrompt: notifPermission === false,
    weatherSetup: (!forecast || forecast.length === 0) && weatherCanEnable,
    weekSessions: weekSessions.length,
    streakWeeks: streak,
    feedback: feedbackCardDue(feedbackState, new Date()),
    blockSummary: !!finishedBlock,
  });

  // Programme (ou met à jour) le bilan du dimanche soir — seulement si les
  // notifications sont déjà autorisées, d'où `notifPermission` dans les
  // dépendances : le bilan se programme dès l'autorisation donnée.
  // Jours actifs (séance faite ou repos) : le texte en tient compte.
  const weekActiveDays = useMemo(
    () => new Set(weekSessions.filter((s) => s.completed).map((s) => s.date.toDateString())).size,
    [weekSessions]
  );
  // Activité la plus régulière, saluée dans la notification du dimanche.
  const weekBest = useMemo(
    () => weekHighlight(weekSessions.map((s) => ({ ...s, label: ACTIVITY_META[s.activityType]?.label ?? "" }))),
    [weekSessions]
  );
  // Seulement pour un cheval dont on peut planifier les séances : un invité en
  // lecture seule n'a rien à préparer.
  const rights = useHorseRights();
  const canPlanWeek = !!horse && (rights.can(horse.id, "manage_sessions") || rights.can(horse.id, "own_sessions"));
  // Bloc de programme en cours : le dimanche annonce sa semaine qui vient.
  const blockWeek = useMemo(() => {
    if (!runningBlock) return null;
    const views = blockWeeksView(runningBlock);
    const week = blockProgress(runningBlock, [], today).week + 1;
    return week <= views.length ? { id: runningBlock.id, week, total: views.length, phase: views[week - 1].phase.title } : null;
  }, [runningBlock, today]);
  useEffect(() => {
    if (!horse || !notifPermission || !canPlanWeek) return;
    scheduleWeeklySummary(horse.id, horse.name, weekActiveDays, weekBest, blockWeek);
    // weekBest se compare par son texte (objet recalculé à chaque rendu).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [horse?.id, horse?.name, weekActiveDays, notifPermission, canPlanWeek, weekBest ? `${weekBest.label}:${weekBest.count}` : "", blockWeek ? `${blockWeek.id}:${blockWeek.week}` : ""]);

  // Rappels de couverture (weather/rugReminder.ts) : seulement si activés
  // dans le Profil et les notifications déjà autorisées ; refaits à chaque
  // ouverture avec la prévision du jour, annulés sinon.
  const rugHorseName = horse && !horse.sharedRole ? horse.name : null;
  const rugKey = weatherHours ? `${weatherHours.length}:${weatherHours[0]?.time ?? ""}` : "";
  useEffect(() => {
    if (notifPermission === null) return;
    const list = rugRemindersOn && notifPermission && rugHorseName ? rugReminders(weatherHours, rugHorseName, new Date()) : [];
    void scheduleRugReminders(list);
    // `rugKey` résume la prévision : pas de nouvelle programmation à chaque rendu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rugRemindersOn, notifPermission, rugHorseName, rugKey]);

  // Rappel du matin (today/morningCheckIn.ts) : activé dans le Profil.
  const morningOn = useMorningCheckInEnabled();
  useEffect(() => {
    if (notifPermission === null) return;
    void scheduleMorningCheckIn(morningOn && notifPermission && rugHorseName ? rugHorseName : null);
  }, [morningOn, notifPermission, rugHorseName]);

  // Bilan du mois, le 1er à 10 h (cf. lib/monthlyReportReminderLogic.ts) :
  // seulement pour un cheval dont on est propriétaire.
  const reportHorseId = horse && !horse.sharedRole ? horse.id : null;
  const reportHorseName = horse?.name ?? null;
  useEffect(() => {
    if (!reportHorseId || !reportHorseName || !notifPermission) return;
    void scheduleMonthlyReportReminder(reportHorseId, reportHorseName);
  }, [reportHorseId, reportHorseName, notifPermission]);

  // « Ton année avec {cheval} est prête » : une fois par an, en décembre (cf.
  // review/wrappedReminderLogic.ts), seulement si l'année a de quoi faire un
  // bilan — jamais pour annoncer un écran vide.
  const wrappedYear = wrappedSeasonYear(today);
  // Calculé de novembre (programmation d'avance) au 10 janvier seulement.
  const wrappedWindow = today.getMonth() >= 10 || (today.getMonth() === 0 && today.getDate() <= 10);
  const wrappedReady = useMemo(
    () =>
      !!reportHorseId &&
      wrappedWindow &&
      hasYearReview(computeYearReview({ horseId: reportHorseId, sessions, appointments, journal }, wrappedYear, today)),
    [reportHorseId, wrappedWindow, sessions, appointments, journal, wrappedYear, today]
  );
  useEffect(() => {
    if (!reportHorseId || !reportHorseName || !notifPermission || !wrappedReady) return;
    void scheduleWrappedReminder(reportHorseId, reportHorseName);
  }, [reportHorseId, reportHorseName, notifPermission, wrappedReady]);

  // Relance d'inactivité (cf. lib/comebackReminderLogic.ts) : repoussée à
  // chaque affichage et à chaque retour au premier plan, elle ne part que si
  // le cavalier ne revient pas pendant 4 puis 11 jours.
  const horseName = horse?.name ?? null;
  useEffect(() => {
    if (!horseName || !notifPermission) return;
    void scheduleComebackReminders(horseName);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void scheduleComebackReminders(horseName);
    });
    return () => sub.remove();
  }, [horseName, notifPermission]);

  // « Presque au palier » (test A/B near_goal_nudge, cf. progress/nearGoalNudge.ts) :
  // reprogrammée à chaque ouverture, elle ne part que si on ne revient pas.
  const nudgeHorseId = horse?.id ?? null;
  useEffect(() => {
    if (!nudgeHorseId || !horseName || !notifPermission) return;
    const now = new Date();
    const r = seasonRosette({ horseId: nudgeHorseId, sessions, appointments, journal, now });
    const badge = nextMilestone(computeMilestones({ horseId: nudgeHorseId, sessions, appointments, journal, programBlocks, now }));
    void refreshNearGoalNudge(nudgeHorseId, {
      horseName,
      rosette:
        r.nextTierAt === null
          ? null
          : {
              remaining: r.nextTierAt - r.ribbons.length,
              tierName: rosetteTierOf(r.tier),
              weekCounted: r.ribbons.some((x) => x.weekKey === weekKey(now)),
              seasonEnd: r.season.end,
            },
      badge: badge ? { title: badge.title, remaining: remainingFor(badge) } : null,
    });
  }, [nudgeHorseId, horseName, notifPermission, sessions, appointments, journal, programBlocks]);

  // Ajout rapide (cf. plan Phase 3 Étape 4 §9) — mêmes hooks/formulaires que
  // Planning et le Horse Hub, rattachement automatique au cheval actif via
  // le mécanisme global existant (aucune deuxième logique de sélection).
  const [quickAddVisible, setQuickAddVisible] = useState(false);
  // `setNotifPermission` est celui déclaré plus haut avec la bannière : quand
  // la programmation d'un rappel échoue (permission révoquée entre-temps),
  // useAppointmentForm le passe à `false` et la bannière apparaît aussitôt.

  const {
    showApptForm,
    setShowApptForm,
    apptForm,
    setApptForm,
    submittingAppt,
    editingApptId,
    reminderUnlocked,
    cancelApptForm,
    handleSubmitAppointment,
    addApptFormEntry,
    updateApptFormEntry,
    removeApptFormEntry,
  } = useAppointmentForm({
    horse: horse ?? null,
    appointments,
    addAppointment,
    updateAppointment,
    isActiveOrTrialing,
    setNotifPermission,
    onEditStart: () => {},
  });

  const {
    showExpenseForm,
    setShowExpenseForm,
    expenseForm,
    setExpenseForm,
    editingExpenseId,
    cancelExpenseForm,
    handleSubmitExpense,
    handlePickExpensePhoto,
  } = useExpenseForm({
    addExpense,
    updateExpense,
    addDocument,
    linkExpenseDocument,
    isActiveOrTrialing,
    // Explicitement le cheval affiché par cet écran, plutôt que de laisser le
    // store retomber sur le cheval actif : c'est le même ici, mais le dire
    // garde le rattachement lisible depuis l'écran (cf. HorseTargetNotice).
    horse: horse ?? null,
  });

  // Séance (faite ou à planifier) par-dessus l'Accueil, cadrée sur le cheval
  // affiché : même hook et même formulaire que le Planning.
  const sessionHorses = useMemo(() => (horse ? [horse] : []), [horse]);
  const sessionHorseIds = useMemo(() => (horse ? [horse.id] : []), [horse]);
  const sessionForm = useSessionForm({
    selectableHorses: sessionHorses,
    defaultHorseIds: sessionHorseIds,
    visibleHorseIds: sessionHorseIds,
    targetHorse: horse ?? null,
  });

  // Scan IA d'un document : préremplit le formulaire de soin ou de dépense
  // ci-dessus, que l'utilisateur vérifie (cf. scan/useScanFlow.tsx).
  const scanFlow = useScanFlow({
    keepPhoto: isActiveOrTrialing,
    onAppointment: (v) => {
      setApptForm((f) => ({ ...f, ...v }));
      setCareMode(false);
      setShowApptForm(true);
    },
    onExpense: (v) => {
      setExpenseForm((f) => ({ ...f, ...v }));
      setShowExpenseForm(true);
    },
  });

  const {
    showJournalForm,
    setShowJournalForm,
    journalForm,
    setJournalForm,
    savingJournal,
    editingJournalId,
    cancelJournalForm,
    handleSubmitJournalEntry,
    handlePickJournalPhoto,
  } = useJournalForm({ addJournalEntry, updateJournalEntry, horse: horse ?? null, onEditStart: () => {} });

  // Suggestion de rapprochement pour le formulaire de dépense (cf.
  // agenda/meta.ts suggestedAppointmentFor, partagé avec planning.tsx/Horse Hub).
  function suggestedAppointmentFor(category: ExpenseCategory): Appointment | null {
    return findSuggestedAppointment(horseAppointments, category);
  }

  // Formulaires d'ajout en bas de l'écran : ouverts depuis plus haut (carte
  // Premiers pas), ils restaient hors de vue — cf. useScrollToOnOpen.
  const { scrollRef } = useScrollToOnOpen(false);

  const todos = useTodos();

  function handleQuickAdd(option: QuickAddOption) {
    setQuickAddVisible(false);
    switch (option) {
      case "direct":
        // Écran modal (pas un onglet) : il se pousse par-dessus l'onglet courant.
        router.push("/ride");
        return;
      case "seance":
        // Par-dessus l'Accueil (1.4.0), comme le soin et le souvenir : le
        // cheval réagit sur « La semaine de … » juste après l'enregistrement.
        // Même formulaire que le Planning (cf. sessions/useSessionForm.ts).
        sessionForm.openCreateForm(undefined, requestedSessionForm("1"));
        return;
      case "soin":
        // Un soin noté (« Enregistrer ») : daté d'aujourd'hui, cf. recordedCareForm.
        setApptForm((f) => recordedCareForm(f, new Date()));
        setCareMode(true);
        setShowApptForm(true);
        return;
      case "rendezvous":
        setApptForm((f) => withAppointmentType(f, "autre"));
        setCareMode(false);
        setShowApptForm(true);
        return;
      case "concours":
        setApptForm((f) => withAppointmentType(f, "concours"));
        setCareMode(false);
        setShowApptForm(true);
        return;
      case "depense":
        setShowExpenseForm(true);
        return;
      case "journal":
        setShowJournalForm(true);
        return;
      case "tache":
        router.push("/todo-modal");
        return;
      case "scan":
        void scanFlow.start();
        return;
    }
  }

  // Premiers pas retirés de l'Accueil en 1.4.0 : « La semaine de … » propose
  // les mêmes gestes (séance, soin, photo par son portrait).

  return (
    <EngagementSlotProvider>
    <Screen
      scrollRef={scrollRef}
      refreshControl={<RefreshControl refreshing={pullRefreshing} onRefresh={onPullRefresh} tintColor={colors.primary} />}
    >
      <FadeInView>
        {/* Un seul formulaire à la fois : le « + » s'efface pendant un ajout. */}
        <TodayHeader
          horse={horse ?? null}
          onAdd={showApptForm || showExpenseForm || showJournalForm ? undefined : () => setQuickAddVisible(true)}
        />
      </FadeInView>

      {/* Sélecteur de cheval — visible seulement à partir de 2 chevaux dans
          l'écurie (cf. HorseSwitcher, même composant sur Planning/Agenda). */}
      {horses.length > 1 ? (
        <FadeInView delay={40}>
          <HorseSwitcher />
        </FadeInView>
      ) : null}

      {/* Paiement refusé : en tête, avant tout (cf. subscription/BillingIssueBanner.tsx). */}
      <BillingIssueBanner />
      {helpCards.tabTip ? <TabTip tab="today" /> : null}
      {/* Visite d'accueil (4 écrans, une fois, après l'onboarding). */}
      <WelcomeTour horseName={horse?.name ?? null} />
      <SyncStatusBanners
        saveFailed={saveFailed}
        pendingSync={pendingSync}
        rejectedSync={rejectedSync}
        conflictSync={conflictSync}
        onRetryRejected={() => void refreshFromCloud()}
      />

      {/* Ce qui demande une action passe avant tout (2026-11-15) : « À
          surveiller » et l'alerte météo, puis le gros bouton du jour
          (décision du 2026-12-12 : un écran, une question, une action). */}
      {alerts.length > 0 ? <AlertsCard alerts={alerts} /> : null}
      {weatherWarning ? <WeatherWarningBanner warning={weatherWarning} /> : null}

      <FadeInView delay={52}>
        <SessionDonePrompt session={prompted} onDismiss={dismissPrompt} />
      </FadeInView>

      {horse && reviewYear !== null ? <YearReviewBanner horse={horse} year={reviewYear} /> : null}

      {/* Le gros bouton. Programme en cours : « Ton programme » et rien
          d'autre (décision du 2026-12-13 : un seul plan à la fois, la
          suggestion du jour s'efface). Sinon la séance d'aujourd'hui ; sinon
          « Ton coach » (la prochaine séance et son programme, cf. coach/CoachCard.tsx). */}
      {horse ? (
        runningBlock ? (
          <FadeInView delay={50}>
            <ProgramHeroCard block={runningBlock} horse={horse} from="home" now={today} />
          </FadeInView>
        ) : homeHeroData.hero ? (
          <FadeInView delay={50}>
            <HomeHeroCard horse={horse} sessions={horseSessions} hero={homeHeroData} onToggleDone={toggleSessionDone} />
          </FadeInView>
        ) : (
          <CoachCard horse={horse} />
        )
      ) : null}

      {/* « Comment va … aujourd'hui ? » : une question par jour (1.4.0). */}
      {horse ? <CheckInCard horseId={horse.id} horseName={horse.name} /> : null}

      {/* Charte Indigo Lin : la scène du cheval vivant (1.5.0, éteinte par
          défaut), puis le tableau de bord — bien-être du jour, série de la
          semaine, prochain soin et dernière séance (cf. HomeDashboard). */}
      {/* Rien de prévu : « Aujourd'hui » propose déjà de planifier, pas de doublon. */}
      {horse ? (
        <FadeInView delay={50}>
          <HomeDashboard
            horseId={horse.id}
            horseName={horse.name}
            horse={horse}
            onWeekAction={(need) => handleQuickAdd(need === "bouger" ? "seance" : need === "soigner" ? "soin" : "journal")}
            sessions={sessions}
            appointments={appointments}
            journal={journal}
            streak={streak}
            jokers={streakJokers}
            now={today}
          />
        </FadeInView>
      ) : null}

      {/* « Aujourd'hui » : seulement ce que le gros bouton ne montre pas déjà
          (rendez-vous, autres séances) ; vide, il disparaît (sans cheval, il
          garde « Planifier une séance »). */}
      {!horse || todayRest.length > 0 || partnerToday ? (
        <TodaySection
          todayEvents={todayRest}
          alerts={alerts}
          nextEvent={nextEvent}
          partnerToday={partnerToday}
          onToggleDone={toggleSessionDone}
        />
      ) : null}

      {/* « À faire » : le quotidien, juste après ce qui demande une action.
          Vide, la carte reste cachée pour un cheval possédé (comme avant la
          1.4.0) : « La semaine de … » porte déjà les appels à l'action. */}
      {todos.length > 0 || !horse || !!horse.sharedRole ? (
        <FadeInView delay={54}>
          <TodoCard />
        </FadeInView>
      ) : null}

      {/* Météo et conseil du jour, remontés en tête à la demande de
          l'utilisateur (2026-09-23). Ils restent SOUS les bannières de
          sauvegarde : celles-ci signalent une perte de données possible, et
          rien ne doit passer devant. Le bilan hebdomadaire, lui, reste en bas. */}
      <FadeInView delay={53}>
        <WeatherForecastStrip hideSetup={!helpCards.weatherSetup} />
      </FadeInView>

      {/* Une seule carte d'aide à la fois (cf. today/homeHelpCards.ts). */}
      {helpCards.blockSummary && finishedBlock && horse ? <BlockSummaryCard block={finishedBlock} horseName={horse.name} /> : null}
      {helpCards.dailyTip ? <DailyTipCard discipline={riderProfile.mainDiscipline} /> : null}
      {helpCards.feedback ? <FeedbackCard /> : null}

      {helpCards.notificationPrompt ? (
        <NotificationPrompt
          state={notifState}
          horseName={horse?.name ?? null}
          onAnswer={(granted) => {
            setNotifPermission(granted);
            setNotifState(granted ? "granted" : "denied");
          }}
        />
      ) : null}

      {/* Bilan du mois, offres et relances — APRÈS « À surveiller » : une
          alerte santé passe avant tout message d'engagement. Chacun se masque
          seul une fois sans objet, ou à la demande. */}
      {/* Offre de retour — comptes redevenus gratuits uniquement, quand le
          serveur en propose une (cf. subscription/WinbackCard.tsx). */}
      <WinbackCard />
      {/* Fin d'essai : les 3 derniers jours, ce que l'essai a apporté (cf.
          subscription/trialRecap.ts). */}
      <TrialRecapCard />
      <MemoryCard />
      {horse ? (
        <MonthlyRecapCard horseId={horse.id} horseName={horse.name} sessions={sessions} appointments={appointments} />
      ) : null}

      <RemindersUpsellCard />
      <ReferralNudgeCard />
      {/* Relance Premium périodique, rare et jamais par-dessus un autre
          paywall (cf. subscription/premiumNudgeLogic.ts). Ne rend rien. */}
      <PremiumNudge horseId={horse?.id ?? null} />

      {laterEvents.length > 0 ? <UpcomingCard events={laterEvents} /> : null}

      {/* Ajout rapide (cf. plan Phase 3 Étape 4 §9) — le déclencheur cède la
          place au formulaire ouvert, même principe que Planning/Horse Hub
          (jamais les deux affichés en même temps). */}
      <FormSheet
        visible={sessionForm.showForm || showApptForm || showExpenseForm || showJournalForm}
        kind={sheetKind({
          session: sessionForm.showForm,
          appointment: showApptForm,
          expense: showExpenseForm,
          journal: showJournalForm,
          editing: !!(sessionForm.editingId || editingApptId || editingExpenseId || editingJournalId),
        })}
        title={
          sessionForm.showForm
            ? t("Séance")
            : showApptForm
            ? editingApptId
              ? t("Modifier le rendez-vous")
              : careMode
                ? t("Soin")
                : t("Rendez-vous")
            : showExpenseForm
              ? editingExpenseId
                ? t("Modifier la dépense")
                : t("Dépense")
              : editingJournalId
                ? t("Modifier le souvenir")
                : t("Souvenir")
        }
      >
        {sessionForm.showForm ? (
          <SessionFormCard {...sessionForm.cardProps} />
        ) : showApptForm ? (
          <AppointmentForm
            careMode={careMode}
            show={showApptForm}
            form={apptForm}
            setForm={setApptForm}
            editingApptId={editingApptId}
            reminderUnlocked={reminderUnlocked}
            submitting={submittingAppt}
            targetHorseName={horse?.name ?? null}
            onOpen={() => (setCareMode(false), setShowApptForm(true))}
            onCancel={cancelApptForm}
            onSubmit={handleSubmitAppointment}
            onAddEntry={addApptFormEntry}
            onUpdateEntry={updateApptFormEntry}
            onRemoveEntry={removeApptFormEntry}
          />
        ) : showExpenseForm ? (
          <ExpenseForm
            show={showExpenseForm}
            form={expenseForm}
            setForm={setExpenseForm}
            editingExpenseId={editingExpenseId}
            suggestedAppointmentFor={suggestedAppointmentFor}
            targetHorseName={horse?.name ?? null}
            onOpen={() => setShowExpenseForm(true)}
            onCancel={cancelExpenseForm}
            onSubmit={handleSubmitExpense}
            onPickPhoto={handlePickExpensePhoto}
          />
        ) : showJournalForm ? (
          <JournalForm
            show={showJournalForm}
            form={journalForm}
            setForm={setJournalForm}
            editingJournalId={editingJournalId}
            saving={savingJournal}
            targetHorseName={horse?.name ?? null}
            onOpen={() => setShowJournalForm(true)}
            onCancel={cancelJournalForm}
            onSubmit={handleSubmitJournalEntry}
            onPickPhoto={handlePickJournalPhoto}
          />
        ) : null}
      </FormSheet>

      {/* Le bilan de la semaine vit désormais dans la carte de série du
          tableau de bord (jours de la semaine, série), en haut de l'écran. */}

    </Screen>
    <QuickAddSheet visible={quickAddVisible} onClose={() => setQuickAddVisible(false)} onSelect={handleQuickAdd} withScan={SCAN_ENABLED} />
    {scanFlow.overlay}
    <PickerOverlaySlot />
    </EngagementSlotProvider>
  );
}

export default lazyTab(TodayScreen);
