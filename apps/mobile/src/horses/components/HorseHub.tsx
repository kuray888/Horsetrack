import { useState } from "react";
import { TabTip } from "@/onboarding/components/TabTip";
import { sheetKind } from "@/lib/formSession";
import { recordedCareForm, withAppointmentType } from "@/agenda/formDefaults";
import { HorseStatsStrip } from "@/horses/components/HorseStatsStrip";
import { horseStats } from "@/horses/horseStats";
import { streakSummary } from "@/lib/progress";
import { categoryColorsFor } from "@/theme/palettes";
import { PRO_ENABLED } from "@/lib/features";
import { Alert, Share, TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { Screen } from "@/components/Screen";
import { useScrollToOnOpen } from "@/components/useScrollToOnOpen";
import { FadeInView } from "@/components/FadeInView";
import { BackButton } from "@/components/BackButton";
import { useTheme, useThemeColors } from "@/theme/ThemeProvider";
import { useHorses } from "@/horses/store";
import { useWeight } from "@/horses/weightStore";
import { useGoals } from "@/goals/store";
import { buildHorseShareText } from "@/horses/shareHorseText";
import { DOWNLOAD_URL } from "@/lib/links";
import { useSubscription } from "@/subscription/store";
import { useSessions } from "@/sessions/store";
import { useAgenda, daysFromNow, type Appointment, type ExpenseCategory } from "@/agenda/store";
import { computeSessionStats } from "@/sessions/stats";
import { formatDuration, formatDate, WEEK_DAYS_FULL } from "@/lib/dateFormat";
import {
  APPT_META,
  daysUntilLabel,
  dueLabel,
  formatAmount,
  suggestedAppointmentFor as findSuggestedAppointment,
} from "@/agenda/meta";
import { findNextDue, findNextCompetition } from "@/agenda/upcoming";
import { buildActivityEntries } from "@/agenda/activity";
import { useWeekNeedsState } from "@/today/weekNeedsStore";
import { completedWeeks } from "@/today/weekNeedsState";
import { ActivityFeed } from "@/agenda/components/ActivityFeed";
import { PickerOverlaySlot } from "@/components/PickerOverlay";
import { InvitePartnerCard } from "@/horses/components/InvitePartnerCard";
import { HorseModuleGrid, HorseModuleGroup, HorseModuleRow, HorseModuleTile } from "@/horses/components/HorseModuleCard";
import { HorseBanner } from "@/horses/components/HorseBanner";
import { HorseMilestonesCard } from "@/horses/components/HorseMilestonesCard";
import { RosetteCard } from "@/progress/components/RosetteCard";
import { FormSheet } from "@/components/FormSheet";
import { QuickAddSheet, type QuickAddOption } from "@/components/QuickAddSheet";
import { TodoCard } from "@/todos/components/TodoCard";
import { useAppointmentForm } from "@/agenda/hooks/useAppointmentForm";
import { AppointmentForm } from "@/agenda/components/AppointmentForm";
import { useExpenseForm } from "@/agenda/hooks/useExpenseForm";
import { ExpenseForm } from "@/agenda/components/ExpenseForm";
import { useJournalForm } from "@/agenda/hooks/useJournalForm";
import { JournalForm } from "@/agenda/components/JournalForm";
import { t } from "@/i18n";
import { useHorseDetails } from "@/extras/store";
import { hasFeeding, hasIdentity, hasPartnership } from "@/extras/model";
import { useHorseRights } from "@/horses/useHorseRights";
import { useSlots } from "@/planning/slotsStore";
import { activeSlots } from "@/planning/slots";
import { featuredReviewYear } from "@/review/yearReview";
import { healthTileTone } from "@/horses/healthTileTone";
import { SectionHeader } from "@/components/SectionHeader";
import { withFromHorse } from "@/horses/components/withFromHorse";
import { hapticTap, hapticSuccess, hapticError, hapticSelection } from "@/lib/haptics";
import { animateNextLayout } from "@/lib/motion";
import { dossierSummary } from "@/horses/dossierSummary";
import { leaveSharedHorse } from "@/lib/sharing";
import { track } from "@/lib/analytics";

const CARD = "rounded-card bg-surface p-5 shadow-card";

/**
 * Fiche cheval — hub principal de Horsetrack : identité, modules (résumés
 * réels, pas de données fictives) et activité récente. Toute création via
 * l'ajout rapide passe par les hooks déjà utilisés ailleurs
 * (useAppointmentForm/useExpenseForm/useJournalForm) — aucune logique métier
 * propre à cet écran.
 *
 * Composant plutôt qu'écran depuis qu'il s'affiche à DEUX endroits :
 *
 * - empilé au-dessus des onglets, quand on ouvre un cheval depuis la liste
 *   (cf. app/horse/[id]/index.tsx) ;
 * - directement DANS l'onglet « Chevaux » quand l'écurie ne compte qu'un
 *   cheval (cf. app/(tabs)/chevaux.tsx) — une liste d'une seule ligne
 *   n'apprend rien et coûtait un appui de plus vers l'écran le plus utilisé
 *   de l'app.
 *
 * La bascule passe par `inTab` plutôt que par une redirection : un écran
 * intermédiaire qui redirige à son montage, même via `<Redirect>`, plantait
 * en TestFlight (cf. horses/horseHubNavigation.test.ts et l'ancien
 * horse/[id]/entrainement.tsx). On ne refait pas ça.
 */
export function HorseHub({ horseId, inTab = false }: { horseId: string | undefined; inTab?: boolean }) {
  const colors = useThemeColors();
  const cat = categoryColorsFor(useTheme().scheme);
  const id = horseId;
  // Tampons « Semaine complète » du Carnet de vie (cf. today/weekStamps.ts).
  const weekState = useWeekNeedsState();
  // Identité et alimentation (cf. extras/store.ts), avant tout retour anticipé.
  const details = useHorseDetails(horseId);
  const { horses, selectHorse, syncFailed, retrySync, dropSharedHorse } = useHorses();
  const { isActiveOrTrialing, isPro } = useSubscription();
  const { sessions } = useSessions();
  const { measurements } = useWeight();
  const { goals } = useGoals();
  const {
    appointments,
    documents,
    journal,
    expenses,
    addAppointment,
    updateAppointment,
    addExpense,
    updateExpense,
    addDocument,
    linkExpenseDocument,
    addJournalEntry,
    updateJournalEntry,
  } = useAgenda();

  const horse = horses.find((h) => h.id === id);
  const isOwner = !!horse && !horse.sharedRole;
  const [leaving, setLeaving] = useState(false);

  /** Une personne à qui le cheval est partagé (DP, cavalier…) le quitte
   * elle-même, sans attendre que le propriétaire la retire. */
  function confirmLeave() {
    if (!horse || !horse.sharedRole || leaving) return;
    const { id: horseId, name } = horse;
    Alert.alert(
      t("Quitter {name} ?", { name }),
      t("Tu n'auras plus accès à {name}. Tes séances restent chez son propriétaire. Il pourra te réinviter.", { name }),
      [
        { text: t("Annuler"), style: "cancel" },
        {
          text: t("Quitter"),
          style: "destructive",
          onPress: () => {
            setLeaving(true);
            leaveSharedHorse(horseId)
              .then((ok) => {
                if (!ok) {
                  hapticError();
                  Alert.alert(t("Impossible de quitter ce cheval"), t("Vérifie ta connexion et réessaie."));
                  return;
                }
                hapticSuccess();
                track("shared_horse_left", {});
                if (!inTab) router.back();
                dropSharedHorse(horseId);
              })
              .finally(() => setLeaving(false));
          },
        },
      ]
    );
  }
  // Droits du rôle sur ce cheval (cf. lib/permissions.ts) : budget réservé au
  // propriétaire et au gérant, fiche modifiable par eux seuls.
  const rights = useHorseRights();
  const allSlots = useSlots();

  /** Consulter une fiche ne change PLUS le cheval actif global : ouvrir la
   * fiche de B depuis une alerte de l'Accueil recadrait silencieusement
   * Accueil/Planning/Agenda sur B, et il fallait s'en apercevoir en revenant
   * sur l'onglet. Deux conséquences, traitées dans cet écran :
   *
   * 1. Les créations de cette fiche visent `horse` EXPLICITEMENT (cf. les
   *    trois hooks plus bas, qui le reçoivent en paramètre) au lieu de
   *    compter sur le cheval globalement sélectionné.
   * 2. Les cartes qui renvoient vers un onglet cadré sur le cheval actif
   *    (cf. `focusThisHorse`, après le garde `!horse`) le sélectionnent AVANT de
   *    naviguer : le changement de contexte devient le résultat visible d'un
   *    appui, sur un écran qui affiche HorseSwitcher et le nom du cheval —
   *    plus un effet de bord du simple fait d'avoir regardé une fiche. */

  // notifPermission n'est utile qu'à scheduleApptReminder (cf.
  // useAppointmentForm) — cet écran n'affiche pas de bannière dessus,
  // contrairement à l'Accueil, donc seul le setter est nécessaire.
  const [, setNotifPermission] = useState<boolean | null>(null);
  const [quickAddVisible, setQuickAddVisible] = useState(false);
  // Ouvert par « Soin » : le formulaire le dit (pas « Rendez-vous »).
  const [careMode, setCareMode] = useState(false);
  const [dossierOpen, setDossierOpen] = useState(false);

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
    // Cette fiche ne change pas le cheval actif (cf. le commentaire en tête
    // de l'écran) : elle doit donc dire elle-même sur quel cheval elle écrit.
    horse: horse ?? null,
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

  const { scrollRef } = useScrollToOnOpen(false);

  if (!horse) {
    return (
      <Screen>
        {inTab ? null : <BackButton />}
        <FadeInView>
          <View className={`${CARD} items-center gap-2`}>
            <MaterialCommunityIcons name="horse-variant" size={28} color={colors.textMuted} />
            <Text className="text-subhead text-muted">{t("Ce cheval est introuvable.")}</Text>
          </View>
        </FadeInView>
      </Screen>
    );
  }

  const today = daysFromNow(0);
  const horseAppointments = appointments.filter((a) => a.horseId === horse.id);
  const horseExpenses = expenses.filter((e) => e.horseId === horse.id);
  const horseSlotCount = activeSlots(
    allSlots.filter((sl) => sl.horseId === horse.id),
    new Date()
  ).length;
  const horseJournal = journal.filter((j) => j.horseId === horse.id);
  const horseDocuments = documents.filter((d) => d.horseId === horse.id);
  // Un seul objectif mis en avant (cf. audit produit mini-sprint) : le plus
  // proche dans le temps s'il y en a plusieurs pour ce cheval, sinon le
  // premier trouvé — pas de nouveau module, juste une carte optionnelle qui
  // réutilise le modèle Goal existant (cf. goals/store.tsx).
  const horseGoal = goals
    .filter((g) => g.horseId === horse.id)
    .sort((a, b) => (a.targetDate?.getTime() ?? Infinity) - (b.targetDate?.getTime() ?? Infinity))[0] ?? null;
  const horseSessions = sessions.filter((s) => s.horseId === horse.id);

  /** Rend ce cheval actif — appelé AVANT de partir vers un onglet cadré sur
   * le cheval actif (cf. le commentaire en tête de l'écran), jamais au simple
   * montage. Les `router.dismissTo` restent écrits sur place : seul
   * `dismissTo` retrouve l'instance "(tabs)" déjà montée au lieu d'en empiler
   * une seconde (cf. horseHubNavigation.test.ts), et l'inliner garde le
   * chemin littéral typé par expo-router. */
  const focusThisHorse = () => selectHorse(horse.id);

  /** Va vers un onglet. Empilé au-dessus des onglets, seul `dismissTo`
   * retrouve l'instance « (tabs) » déjà montée au lieu d'en empiler une
   * seconde — c'est ce qui causait un crash natif (cf. le commentaire de la
   * carte Entraînement plus bas, et horseHubNavigation.test.ts). Rendu DANS
   * un onglet, il n'y a rien à dépiler : une navigation normale suffit, et
   * `dismissTo` n'aurait pas de cible. */
  function goToTab(href: Parameters<typeof router.dismissTo>[0]) {
    if (inTab) router.navigate(href);
    // La fiche se ferme : l'onglet affiche « ‹ Nom du cheval » pour y revenir
    // (cf. BackToHorseChip).
    else if (horse) router.dismissTo(withFromHorse(href as string | { pathname: string; params?: Record<string, string> }, horse.id) as typeof href);
    else router.dismissTo(href);
  }

  // Suggestion de rapprochement pour le formulaire de dépense (cf.
  // agenda/meta.ts suggestedAppointmentFor, partagé avec today.tsx/planning.tsx).
  function suggestedAppointmentFor(category: ExpenseCategory): Appointment | null {
    return findSuggestedAppointment(horseAppointments, category);
  }

  // — Modules —
  const nextDue = findNextDue(appointments, horse.id, today);
  const santeValue = nextDue ? dueLabel(nextDue.type, nextDue.nextDueDate!) : t("Aucune échéance");

  const stats = computeSessionStats(horseSessions, new Date(2000, 0, 1), new Date());
  const entrainementValue =
    stats.sessionCount > 0
      ? t("{sessionCount} séance{v} · {formatDuration}", { sessionCount: stats.sessionCount, v: stats.sessionCount > 1 ? "s" : "", formatDuration: formatDuration(stats.totalMinutes) })
      : t("Aucune séance faite");

  const nextCompetition = findNextCompetition(appointments, horse.id, today);
  const concoursValue = nextCompetition
    ? `${nextCompetition.title || t("Concours")} · ${formatDate(nextCompetition.date)}`
    : t("Aucun concours prévu");

  const journalValue = horseJournal.length > 0 ? (horseJournal.length > 1 ? t("{n} souvenirs", { n: horseJournal.length }) : t("1 souvenir")) : t("Aucun souvenir");

  const now = new Date();
  const monthTotal = horseExpenses
    .filter((e) => e.date.getFullYear() === now.getFullYear() && e.date.getMonth() === now.getMonth())
    .reduce((sum, e) => sum + e.amount, 0);
  const budgetValue = monthTotal > 0 ? t("{formatAmount} ce mois", { formatAmount: formatAmount(monthTotal, "EUR") }) : t("Rien ce mois-ci");

  const documentsValue =
    horseDocuments.length > 0 ? t("{length} document{v}", { length: horseDocuments.length, v: horseDocuments.length > 1 ? "s" : "" }) : t("Aucun document");

  const horseMeasurements = measurements.filter((m) => m.horseId === horse.id).sort((a, b) => b.date.getTime() - a.date.getTime());
  const previousMeasurement = horseMeasurements[1] ?? null;
  const weightTrend = previousMeasurement ? horseMeasurements[0].weightKg - previousMeasurement.weightKg : null;
  const keyStats = horseStats({
    horseId: horse.id,
    sessions,
    streakWeeks: streakSummary({ horseId: horse.id, sessions, appointments, journal }).current,
    weightKg: horse.weightKg,
  });
  // Évolution en photos : les photos du jour du journal de ce cheval.
  const photoCount = journal.filter((e) => e.horseId === horse.id && !!e.photoUri).length;
  const weightValue = horse.weightKg
    ? t("{weightKg} kg{v}", { weightKg: horse.weightKg, v: weightTrend ? ` · ${weightTrend > 0 ? "+" : ""}${weightTrend} kg` : "" })
    : t("Aucune mesure");

  const identityValue = details && hasIdentity(details.identity)
    ? details.identity.sire.trim()
      ? t("SIRE {sire}", { sire: details.identity.sire.trim().toUpperCase() })
      : details.identity.stable.trim() || t("Renseignée")
    : t("SIRE, puce, assurance, écurie");
  const firstMeal = details?.feeding.meals.find((m) => m.ration.trim());
  const feedingValue = details && hasFeeding(details.feeding)
    ? firstMeal
      ? `${firstMeal.label} : ${firstMeal.ration}`
      : t("Ration renseignée")
    : t("Ration, foin, compléments");

  const partnership = details?.partnership;
  const partnershipValue =
    partnership && hasPartnership(partnership)
      ? [partnership.riderName.trim(), partnership.days.map((d) => WEEK_DAYS_FULL[d - 1].slice(0, 3).toLowerCase()).join(", ")]
          .filter(Boolean)
          .join(" · ")
      : t("Jours de monte, participation aux frais");

  // Bilan de l'année : celle qui se termine en décembre / début janvier,
  // sinon l'année en cours (cf. review/yearReview.ts).
  const featuredYear = featuredReviewYear(new Date());
  const reviewInSeason = featuredYear !== null;
  const reviewYear = featuredYear ?? new Date().getFullYear();

  const activityEntries = buildActivityEntries(horse.id, { sessions, appointments, journal, expenses, weekStamps: completedWeeks(weekState, horse.id) });

  const thisHorseId = horse.id;

  function handleQuickAdd(option: QuickAddOption) {
    setQuickAddVisible(false);
    switch (option) {
      case "direct":
        // Écran modal, pas un onglet : il se pousse par-dessus la fiche. Ce
        // choix de la feuille ne faisait rien ici (cas absent).
        router.push({ pathname: "/ride", params: { horseId: thisHorseId } });
        return;
      case "cheval":
        router.push("/add-horse-modal");
        return;
      case "seance":
        // ?openForm=session ouvre directement le formulaire de création dans
        // Planning. `focusThisHorse` d'abord (même raison que les cartes de
        // modules) : Planning cadre son formulaire sur le cheval actif, et ce
        // Hub ne le sélectionne plus à l'ouverture. `ts` rend chaque appui
        // unique (cf. son commentaire dans planning.tsx) : sans lui, rouvrir
        // le formulaire une deuxième fois depuis ce Hub ne faisait rien si
        // Planning était resté monté avec la même valeur "session" depuis la
        // visite précédente.
        focusThisHorse();
        goToTab({ pathname: "/(tabs)/planning", params: { openForm: "session", ts: freshToken() } });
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
        router.push({ pathname: "/todo-modal", params: { horseId: thisHorseId } });
        return;
    }
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={inTab ? [] : ["bottom"]}>
    <Screen scrollRef={scrollRef}>
      {/* Barre du haut : retour (rien où revenir depuis un onglet) et « + »
          à droite, au même endroit que sur les autres écrans — c'était un
          bouton flottant en bas, le seul de l'app. */}
      <View className="flex-row items-center justify-between">
        {inTab ? <View /> : <BackButton />}
        <TouchableOpacity
          onPress={() => {
            hapticTap();
            setQuickAddVisible(true);
          }}
          activeOpacity={0.8}
          hitSlop={6}
          accessibilityLabel={t("Ajouter")}
          accessibilityRole="button"
          testID="hub-add"
          className="h-11 w-11 items-center justify-center rounded-full bg-primary shadow-card"
        >
          <MaterialCommunityIcons name="plus" size={24} color={colors.textOnPrimary} />
        </TouchableOpacity>
      </View>
      {/* Bannière de synchro : elle vivait dans la liste des chevaux, que
          cet onglet n'affiche plus pour une écurie d'un seul cheval — sans
          elle, un échec de synchro redeviendrait invisible (cf. audit du
          2026-09-16). */}
      {inTab && syncFailed ? (
        <FadeInView>
          <View className="flex-row items-center gap-3 rounded-card bg-warning/15 p-4">
            <MaterialCommunityIcons name="cloud-off-outline" size={20} color={colors.warning} />
            <Text className="flex-1 text-subhead text-text">
              {t("Certaines modifications ne sont pas encore synchronisées.")}
            </Text>
            <TouchableOpacity accessibilityRole="button" onPress={() => retrySync()} hitSlop={8}>
              <Text className="text-subhead font-bold text-warning">{t("Réessayer")}</Text>
            </TouchableOpacity>
          </View>
        </FadeInView>
      ) : null}
      <FadeInView>
        <HorseBanner
          horse={horse}
          isOwner={isOwner}
          onEdit={() => router.push(`/edit-horse-modal?id=${horse.id}`)}
        />
      </FadeInView>
      {inTab ? <TabTip tab="chevaux" /> : null}

      {/* La rosette de la saison, au centre de la fiche (1.4.0) : elle
          s'enrichit avec la régularité (cf. progress/seasonRosette.ts). */}
      <FadeInView delay={10}>
        <RosetteCard horseId={horse.id} horseName={horse.name} sessions={sessions} appointments={appointments} journal={journal} />
      </FadeInView>

      {/* Badges du couple, juste sous le flot : toute la progression
          ensemble (décision du 2026-12-08 ; ils étaient tout en bas, après
          l'administratif). Des faits réels, jamais des points pour avoir
          ouvert l'app. */}
      <FadeInView delay={15}>
        <HorseMilestonesCard
          horseId={horse.id}
          horseName={horse.name}
          sessions={sessions}
          appointments={appointments}
          journal={journal}
        />
      </FadeInView>

      {/* Les chiffres d'abord, le détail ensuite (charte Indigo Lin). */}
      <FadeInView delay={20}>
        <HorseStatsStrip stats={keyStats} />
      </FadeInView>

      {/* Actions de la fiche. « Modifier » faisait doublon avec le crayon de
          la bannière : sa place revient à l'action la plus fréquente,
          planifier une séance — utile aussi pour un cheval partagé, d'où
          cette rangée affichée à tous (Partager et Fiche restent au
          propriétaire). */}
      <FadeInView delay={40}>
        <View className="flex-row gap-2">
          <TouchableOpacity accessibilityRole="button"
            onPress={() => handleQuickAdd("seance")}
            activeOpacity={0.8}
            className="flex-1 flex-row items-center justify-center gap-2 rounded-card bg-primary p-3"
          >
            <MaterialCommunityIcons name="calendar-plus" size={16} color={colors.textOnPrimary} />
            <Text className="text-subhead font-bold text-on-primary">{t("Planifier")}</Text>
          </TouchableOpacity>
          {isOwner ? (
            <TouchableOpacity accessibilityRole="button"
              onPress={() => router.push(`/share-horse-modal?horseId=${horse.id}`)}
              activeOpacity={0.8}
              testID="hub-share"
              className="flex-1 flex-row items-center justify-center gap-2 rounded-card border border-border p-3"
            >
              <MaterialCommunityIcons name="account-multiple-plus-outline" size={16} color={colors.text} />
              <Text className="text-subhead font-semibold text-text">{t("Partager")}</Text>
            </TouchableOpacity>
          ) : null}
          {isOwner ? (
            <TouchableOpacity accessibilityRole="button"
              onPress={() => Share.share({ message: buildHorseShareText(horse, DOWNLOAD_URL) }).catch(() => {})}
              activeOpacity={0.8}
              accessibilityLabel={t("Envoyer la fiche du cheval")}
              className="flex-1 flex-row items-center justify-center gap-2 rounded-card border border-border p-3"
            >
              <MaterialCommunityIcons name="export-variant" size={16} color={colors.text} />
              <Text className="text-subhead font-semibold text-text">{t("Envoyer")}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </FadeInView>

      {/* Demi-pension renseignée mais cheval partagé avec personne : on
          propose d'inviter la cavalière nommée (cf. InvitePartnerCard). */}
      {isOwner && partnership?.riderName.trim() ? (
        <InvitePartnerCard horseId={horse.id} horseName={horse.name} partnerName={partnership.riderName.trim()} />
      ) : null}

      {/* « À faire » pour ce cheval, y compris les tâches à plusieurs chevaux. */}
      <FadeInView delay={50}>
        <TodoCard horseId={horse.id} horseName={horse.name} />
      </FadeInView>

      {horseGoal ? (
        <FadeInView delay={60}>
          <TouchableOpacity accessibilityRole="button"
            activeOpacity={0.85}
            onPress={() => router.push(`/goal-modal?id=${horseGoal.id}`)}
            className={`${CARD} gap-1`}
          >
            <View className="flex-row items-center gap-2">
              <MaterialCommunityIcons name="target" size={16} color={colors.accent} />
              <Text className="text-footnote font-bold uppercase tracking-wide text-link">{t("Objectif")}</Text>
            </View>
            <Text className="text-body font-bold text-text">{horseGoal.title}</Text>
            <View className="mt-1 flex-row items-center justify-between">
              <Text className="text-subhead text-muted">
                {horseGoal.targetDate ? formatDate(horseGoal.targetDate) : t("Sans échéance")}
              </Text>
              <Text className="text-subhead font-semibold text-link">{t("Voir l'objectif")}</Text>
            </View>
          </TouchableOpacity>
        </FadeInView>
      ) : null}

      {/* L'essentiel, en grille : les quatre usages quotidiens ressortent du
          reste de la fiche au lieu d'être noyés dans treize cartes égales. */}
      <FadeInView delay={80}>
        <HorseModuleGrid>
          <HorseModuleTile
            testID="hub-sante"
            icon="heart-pulse"
            // Orange seulement si une échéance approche (cf. healthTileTone).
            iconColor={healthTileTone(nextDue?.nextDueDate ?? null, today) === "due_soon" ? colors.warning : cat.soin}
            title={t("Santé")}
            value={santeValue}
            onPress={() => router.push(`/horse/${horse.id}/sante`)}
          />
          <HorseModuleTile
            testID="hub-entrainement"
            icon="chart-line"
            iconColor={cat.seance}
            title={t("Entraînement")}
            value={entrainementValue}
            // `goToTab` et pas push/navigate : seul router.dismissTo retrouve
            // l'instance « (tabs) » déjà montée sous la fiche au lieu d'en
            // empiler une seconde (crash TestFlight du 2026-09-05, cf.
            // horseHubNavigation.test.ts). Planning étant cadré sur le cheval
            // actif, `focusThisHorse` le pose juste avant.
            onPress={() => {
              focusThisHorse();
              goToTab("/(tabs)/planning?filter=session");
            }}
          />
          <HorseModuleTile
            testID="hub-journal"
            icon="notebook-outline"
            iconColor={cat.journal}
            title={t("Journal")}
            value={journalValue}
            onPress={() => {
              // Le Journal est une page (plus un onglet depuis l'onglet Coach) :
              // elle s'empile au-dessus de la fiche, retour en arrière inclus.
              router.push(`/journal?horse=${horse.id}`);
            }}
          />
          {rights.can(horse.id, "manage_expenses") ? (
            <HorseModuleTile
              testID="hub-budget"
              icon="wallet-outline"
              iconColor={colors.success}
              title={t("Budget")}
              value={budgetValue}
              onPress={() => router.push(`/horse/${horse.id}/budget`)}
            />
          ) : null}
        </HorseModuleGrid>
      </FadeInView>

      {/* Urgence (1.4.0) : gratuite, sans connexion, toujours à portée
          sur la fiche du cheval. */}
      <FadeInView delay={90}>
        <View className="rounded-card border border-border bg-surface px-4 shadow-card">
          <HorseModuleRow
            icon="phone-alert-outline"
            iconColor={colors.danger}
            title={t("Urgence")}
            value={t("Appeler le vétérinaire, les signes à surveiller")}
            onPress={() => router.push("/emergency")}
          />
          <View className="border-t border-border" />
          {/* Carnet de santé en PDF (gratuit) : il était au bas de l'écran Santé. */}
          <HorseModuleRow
            icon="file-pdf-box"
            iconColor={colors.primary}
            title={t("Carnet de santé (PDF)")}
            value={t("À envoyer au vétérinaire ou à l'acheteur")}
            onPress={() => router.push({ pathname: "/horse/[id]/sante", params: { id: horse.id, export: "1" } })}
          />
        </View>
      </FadeInView>

      {/* Bilan de l'année : mis en avant en saison seulement (décembre,
          début janvier), rangé dans la liste le reste du temps. */}
      {reviewInSeason ? (
        <FadeInView delay={100}>
          <TouchableOpacity
            accessibilityRole="button"
            activeOpacity={0.85}
            onPress={() => router.push({ pathname: "/wrapped", params: { id: horse.id, year: String(reviewYear) } })}
            className="flex-row items-center gap-3 rounded-card bg-primary p-4 shadow-card"
          >
            <View className="h-11 w-11 items-center justify-center rounded-2xl bg-on-primary/20">
              <MaterialCommunityIcons name="party-popper" size={24} color={colors.textOnPrimary} />
            </View>
            <View className="flex-1">
              <Text className="text-title3 font-display text-on-primary">{t("Bilan {year}", { year: reviewYear })}</Text>
              <Text className="text-footnote text-on-primary/85">{t("Ton année avec {name}, à partager", { name: horse.name })}</Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={24} color={colors.textOnPrimary} />
          </TouchableOpacity>
        </FadeInView>
      ) : null}

      {/* « Toute la fiche » alignait douze lignes : rangées en deux groupes,
          ce qu'on suit au fil des semaines et ce qu'on renseigne une fois. */}
      <FadeInView delay={120}>
        <HorseModuleGroup title={t("Suivi")}>
          <HorseModuleRow
            icon="trophy-outline"
            iconColor={colors.accent}
            title={t("Concours")}
            value={concoursValue}
            onPress={() => {
              focusThisHorse();
              goToTab("/(tabs)/planning?filter=concours");
            }}
          />
          <HorseModuleRow
            icon="chart-line"
            iconColor={colors.primary}
            title={t("Progression")}
            value={t("Régularité, temps de travail, poids")}
            onPress={() => router.push(`/horse/${horse.id}/progression`)}
          />
          <HorseModuleRow
            icon="image-multiple-outline"
            iconColor={colors.accent}
            title={t("Évolution en photos")}
            value={photoCount > 0 ? t("{n} photos, avant et maintenant", { n: photoCount }) : t("Une photo par mois pour voir ses progrès")}
            onPress={() => router.push(`/horse/${horse.id}/photos`)}
          />
          <HorseModuleRow
            icon="scale-bathroom"
            iconColor={colors.accent}
            title={t("Poids")}
            value={weightValue}
            onPress={() => router.push(`/horse/${horse.id}/poids`)}
          />
          <HorseModuleRow
            icon="food-apple-outline"
            iconColor={colors.success}
            title={t("Alimentation")}
            value={feedingValue}
            onPress={() => router.push(`/horse/${horse.id}/alimentation`)}
          />
          {/* Fil privé : échanges avec la demi-pension, le coach, le groom. */}
          <HorseModuleRow
            icon="message-text-outline"
            iconColor={colors.accent}
            title={t("Fil")}
            value={t("Commentaires et réactions de ceux qui le suivent")}
            onPress={() => router.push(`/horse/${horse.id}/fil`)}
          />
          {/* Rapport du mois en PDF (Écurie Pro v2) : pour toute l'équipe, les
              dépenses n'y figurent que pour qui y a droit. */}
          <HorseModuleRow
            icon="file-chart-outline"
            iconColor={colors.primary}
            title={t("Rapport du mois")}
            value={t("Séances, soins et tâches en PDF")}
            onPress={() => router.push(`/horse/${horse.id}/rapport`)}
          />
          {!reviewInSeason ? (
            <HorseModuleRow
              icon="party-popper"
              iconColor={colors.accent}
              title={t("Bilan {year}", { year: reviewYear })}
              value={t("Ton année avec {name}, à partager", { name: horse.name })}
              onPress={() => router.push({ pathname: "/wrapped", params: { id: horse.id, year: String(reviewYear) } })}
            />
          ) : null}
        </HorseModuleGroup>
      </FadeInView>

      <FadeInView delay={140}>
        {/* L'administratif tient en une ligne « Dossier », repliée par défaut
            (décision du 2026-12-08 : fiche plus courte) ; rien n'y signale
            d'urgence, les échéances restent sur l'Accueil et le Planning. */}
        <HorseModuleGroup title={t("Administratif")}>
          <HorseModuleRow
            icon="briefcase-outline"
            iconColor={colors.primary}
            title={t("Dossier")}
            value={dossierSummary(horseDocuments.length)}
            expanded={dossierOpen}
            onPress={() => {
              animateNextLayout();
              hapticSelection();
              setDossierOpen((v) => !v);
            }}
          />
          {dossierOpen ? (
            <HorseModuleRow
              icon="folder-outline"
              iconColor={colors.primary}
              title={t("Documents")}
              value={documentsValue}
              onPress={() => router.push(`/horse/${horse.id}/documents`)}
            />
          ) : null}
          {dossierOpen ? (
            <HorseModuleRow
              icon="card-account-details-outline"
              iconColor={colors.primary}
              title={t("Identité")}
              value={identityValue}
              onPress={() => router.push(`/horse/${horse.id}/identite`)}
            />
          ) : null}
          {/* Contacts de l'écurie : on les cherche là où se gèrent les soins
              du cheval, pas seulement dans le Profil (même écran, partagé). */}
          {dossierOpen ? (
            <HorseModuleRow
              icon="card-account-phone-outline"
              iconColor={colors.primary}
              title={t("Contacts")}
              value={t("Véto, maréchal, ostéo, coach : un toucher pour appeler.")}
              onPress={() => router.push("/contacts")}
            />
          ) : null}
          {dossierOpen && rights.can(horse.id, "edit_details") ? (
            <HorseModuleRow
              icon="account-heart-outline"
              iconColor={colors.accent}
              title={t("Demi-pension")}
              value={partnershipValue}
              onPress={() => router.push(`/horse/${horse.id}/demi-pension`)}
            />
          ) : null}
          {/* Créneaux réguliers (Premium) : pour qui organise le
              planning, ou pour toute l'équipe dès qu'il en existe. */}
          {dossierOpen && (rights.can(horse.id, "manage_planning") || horseSlotCount > 0) ? (
            <HorseModuleRow
              icon="calendar-sync-outline"
              iconColor={colors.primary}
              title={t("Créneaux réguliers")}
              value={
                horseSlotCount > 0
                  ? t("{count} par semaine", { count: horseSlotCount })
                  : t("Qui monte, et quand, chaque semaine")
              }
              onPress={() => router.push(`/horse/${horse.id}/creneaux`)}
            />
          ) : null}
          {/* Participation aux frais (Écurie Pro v2) : suivi mois par mois, pour
              qui gère le cheval. */}
          {dossierOpen && PRO_ENABLED && rights.can(horse.id, "manage_fees") && (horse.sharedRole || isPro) ? (
            <HorseModuleRow
              icon="cash-multiple"
              iconColor={colors.success}
              title={t("Participation aux frais")}
              value={t("Qui a versé quoi, mois par mois")}
              onPress={() => router.push(`/horse/${horse.id}/frais`)}
            />
          ) : null}
        </HorseModuleGroup>
      </FadeInView>

      {/* Ouverts depuis le « + » flottant, les formulaires restaient hors de
          vue une fois l'écran défilé jusqu'à l'activité récente. */}
      <FormSheet
        visible={showApptForm || showExpenseForm || showJournalForm}
        kind={sheetKind({
          appointment: showApptForm,
          expense: showExpenseForm,
          journal: showJournalForm,
          editing: !!(editingApptId || editingExpenseId || editingJournalId),
        })}
        title={
          showApptForm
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
        {showApptForm ? (
          <FadeInView delay={200}>
            <AppointmentForm
              careMode={careMode}
              show={showApptForm}
              form={apptForm}
              setForm={setApptForm}
              editingApptId={editingApptId}
              reminderUnlocked={reminderUnlocked}
              submitting={submittingAppt}
              targetHorseName={horse.name}
              onOpen={() => (setCareMode(false), setShowApptForm(true))}
              onCancel={cancelApptForm}
              onSubmit={handleSubmitAppointment}
              onAddEntry={addApptFormEntry}
              onUpdateEntry={updateApptFormEntry}
              onRemoveEntry={removeApptFormEntry}
            />
          </FadeInView>
        ) : null}
        {showExpenseForm ? (
          <FadeInView delay={200}>
            <ExpenseForm
              show={showExpenseForm}
              form={expenseForm}
              setForm={setExpenseForm}
              editingExpenseId={editingExpenseId}
              suggestedAppointmentFor={suggestedAppointmentFor}
              targetHorseName={horse.name}
              onOpen={() => setShowExpenseForm(true)}
              onCancel={cancelExpenseForm}
              onSubmit={handleSubmitExpense}
              onPickPhoto={handlePickExpensePhoto}
            />
          </FadeInView>
        ) : null}
        {showJournalForm ? (
          <FadeInView delay={200}>
            <JournalForm
              show={showJournalForm}
              form={journalForm}
              setForm={setJournalForm}
              editingJournalId={editingJournalId}
              saving={savingJournal}
              targetHorseName={horse.name}
              onOpen={() => setShowJournalForm(true)}
              onCancel={cancelJournalForm}
              onSubmit={handleSubmitJournalEntry}
              onPickPhoto={handlePickJournalPhoto}
            />
          </FadeInView>
        ) : null}

      </FormSheet>

      <FadeInView delay={220}>
        <View className="mt-1">
          <SectionHeader
            title={t("Activité récente")}
            action={{ label: t("Voir tout"), onPress: () => router.push(`/horse/${horse.id}/historique`) }}
          />
        </View>
      </FadeInView>
      <FadeInView delay={240}>
        <ActivityFeed
          entries={activityEntries}
          limit={6}
          emptyMessage={t("Rien à afficher pour l'instant : les séances, soins, entrées de journal et dépenses passées de {name} apparaîtront ici.", { name: horse.name })}
        />
      </FadeInView>
      {horse.sharedRole ? (
        <FadeInView delay={250}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={t("Quitter {name}", { name: horse.name })}
            activeOpacity={0.8}
            disabled={leaving}
            onPress={confirmLeave}
            className="mt-1 items-center rounded-full border border-border p-4"
          >
            <Text className="text-subhead font-semibold text-danger">
              {leaving ? t("Un instant…") : t("Quitter ce cheval")}
            </Text>
          </TouchableOpacity>
        </FadeInView>
      ) : null}
      {/* « Ajouter un cheval » vit normalement dans la liste des chevaux,
          que cet onglet remplace ici : sans ce relais, une écurie d'un seul
          cheval n'aurait plus AUCUN moyen d'en ajouter un deuxième — ni
          d'atteindre le paywall qui va avec. */}
      {inTab ? (
        <FadeInView delay={250}>
          <TouchableOpacity accessibilityRole="button"
            activeOpacity={0.8}
            onPress={() => router.push("/add-horse-modal")}
            className="mt-1 flex-row items-center justify-center gap-2 rounded-card border border-dashed border-primary p-4"
          >
            <MaterialCommunityIcons name="plus" size={20} color={colors.primary} />
            <Text className="text-body font-semibold text-primary">{t("Ajouter un cheval")}</Text>
          </TouchableOpacity>
        </FadeInView>
      ) : null}

    </Screen>

    <QuickAddSheet
      visible={quickAddVisible}
      withHorse={inTab}
      onClose={() => setQuickAddVisible(false)}
      onSelect={handleQuickAdd}
    />
    <PickerOverlaySlot />
    </SafeAreaView>
  );
}

/** Jeton unique d'une ouverture de formulaire (cf. le paramètre `ts` de Planning) :
 * hors du composant, l'heure n'est lue qu'au moment du toucher. */
function freshToken(): string {
  return String(Date.now());
}
