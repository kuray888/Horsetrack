import { memo, useMemo, useState } from "react";
import { TabTip } from "@/onboarding/components/TabTip";
import { sheetKind } from "@/lib/formSession";
import { useStableCallbacks } from "@/hooks/useStableCallbacks";
import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { useLocalSearchParams } from "expo-router";
import { Screen } from "@/components/Screen";
import { FadeInView } from "@/components/FadeInView";
import { PickerOverlaySlot } from "@/components/PickerOverlay";
import { FormSheet } from "@/components/FormSheet";
import { useThemeColors } from "@/theme/ThemeProvider";
import { useHorses } from "@/horses/store";
import { HorseNameBadge } from "@/horses/components/HorseFilterChips";
import { HorseSwitcher } from "@/horses/components/HorseSwitcher";
import { useAgenda, type JournalEntry } from "@/agenda/store";
import { useJournalForm } from "@/agenda/hooks/useJournalForm";
import { JournalForm } from "@/agenda/components/JournalForm";
import { JournalCard } from "@/agenda/components/JournalCard";
import { useHorseRights } from "@/horses/useHorseRights";
import { animateNextLayout } from "@/lib/motion";
import { track } from "@/lib/analytics";
import { hapticTap } from "@/lib/haptics";
import { lazyTab } from "@/components/LazyTab";
import { ScreenTitle } from "@/components/ScreenTitle";
import { SwipeableRow } from "@/components/SwipeableRow";
import { QuickAddSheet, openQuickAddFromTab, type QuickAddOption } from "@/components/QuickAddSheet";
import { LOCALE, t } from "@/i18n";
import { GroupLabel } from "@/components/SectionHeader";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { useToast } from "@/components/Toast";
import { ShowMoreButton } from "@/components/ShowMoreButton";
import { useFreeTier } from "@/subscription/useFreeTier";
import { OlderHistoryCard } from "@/subscription/OlderHistoryCard";
import { EmptyStateButton } from "@/components/EmptyStateButton";
import { BackToHorseChip } from "@/horses/components/BackToHorseChip";
import { EmptyIllustration } from "@/components/EmptyIllustration";

function monthKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}`;
}

/** « Novembre 2026 · 2 souvenirs ». */
function monthTitle(d: Date, all: { date: Date }[]): string {
  const label = d.toLocaleDateString(LOCALE, { month: "long", year: "numeric" });
  const n = all.filter((e) => monthKey(e.date) === monthKey(d)).length;
  const month = label.charAt(0).toUpperCase() + label.slice(1);
  return n === 1 ? t("{month} · 1 souvenir", { month }) : t("{month} · {n} souvenirs", { month, n });
}

const CARD = "rounded-card bg-surface p-5 shadow-card";

/** Entrées affichées d'un coup. Chaque souvenir peut porter une photo : tout
 * rendre à l'ouverture décodait des centaines d'images chez un cavalier qui
 * tient son journal depuis longtemps, et l'onglet ralentissait d'autant. */
const JOURNAL_PAGE_SIZE = 25;

/** Journal global (cf. plan Phase 3 Étape 5) — même formulaire/carte que
 * l'ancien onglet Journal de l'Agenda (`useJournalForm`/`JournalForm`/
 * `JournalCard`, réutilisés tels quels), mais montre les entrées de tous les
 * chevaux avec un filtre. La création suit le filtre quand il cible un
 * cheval précis (cf. `addJournalEntry`'s `horseId` optionnel dans
 * agenda/store.tsx — un seul mécanisme, pas de deuxième source de vérité :
 * override explicite si le filtre est posé, sinon même fallback qu'avant sur
 * le cheval globalement sélectionné). */
function JournalScreen() {
  const colors = useThemeColors();
  const { horses, selectedHorse } = useHorses();
  const { journal, addJournalEntry, updateJournalEntry, removeJournalEntryUndoable } = useAgenda();
  const toast = useToast();
  // Sur un cheval partagé, chacun modifie ses propres souvenirs (cf. lib/permissions.ts).
  const rights = useHorseRights();
  // Filtre initial optionnel (cf. app/horse/[id]/journal.tsx, qui renvoie ici
  // avec ?horse=<id> pour pré-filtrer sur ce cheval) — absent par défaut.
  const { horse: horseParam } = useLocalSearchParams<{ horse?: string }>();
  const [filterHorseId, setFilterHorseId] = useState<string | null>(horseParam ?? null);
  // Journal reste monté entre deux visites (comportement par défaut des Tabs
  // Expo Router) : sans cet ajustement, une deuxième navigation ici avec un
  // ?horse= différent (ex: Horse Hub > Journal d'un autre cheval) ne
  // changerait rien, `useState(horseParam ?? null)` ne s'exécutant qu'au
  // premier montage. Pattern "ajuster l'état pendant le rendu" plutôt qu'un
  // useEffect (cf. react.dev/learn/you-might-not-need-an-effect). Ne touche
  // rien si le paramètre est absent ou ne correspond à aucun cheval, pour ne
  // pas écraser le filtre choisi par l'utilisateur.
  const [syncedHorseParam, setSyncedHorseParam] = useState(horseParam);
  if (horseParam !== syncedHorseParam) {
    setSyncedHorseParam(horseParam);
    if (horseParam && horses.some((h) => h.id === horseParam)) {
      setFilterHorseId(horseParam);
    }
  }
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [quickAddVisible, setQuickAddVisible] = useState(false);

  const filterHorse = filterHorseId ? horses.find((h) => h.id === filterHorseId) ?? null : null;
  // Cheval qui recevra la prochaine entrée créée depuis cet écran : celui du
  // filtre s'il cible un cheval précis, sinon le cheval actif global — même
  // logique que partout ailleurs dans l'app, jamais une sélection propre à
  // cet écran.
  const targetHorse = filterHorse ?? selectedHorse;

  const {
    showJournalForm,
    setShowJournalForm,
    journalForm,
    setJournalForm,
    savingJournal,
    editingJournalId,
    startEditJournal,
    cancelJournalForm,
    handleSubmitJournalEntry,
    handlePickJournalPhoto,
  } = useJournalForm({
    addJournalEntry: (entry) => addJournalEntry(filterHorseId ? { ...entry, horseId: filterHorseId } : entry),
    updateJournalEntry,
    onEditStart: () => setExpandedId(null),
  });

  // Gratuit resserré (cf. subscription/freeTier.ts) : les souvenirs de ses
  // propres chevaux plus anciens que 90 jours sont gardés mais masqués ;
  // ceux d'un cheval partagé restent tous affichés.
  const freeTier = useFreeTier();
  const { sortedJournal, olderHiddenCount } = useMemo(() => {
    const filtered = filterHorseId ? journal.filter((j) => j.horseId === filterHorseId) : journal;
    const cutoff = freeTier.historyCutoff;
    const sharedIds = new Set(horses.filter((h) => h.sharedRole).map((h) => h.id));
    const kept = cutoff
      ? filtered.filter((j) => j.date.getTime() >= cutoff.getTime() || (!!j.horseId && sharedIds.has(j.horseId)))
      : filtered;
    return {
      sortedJournal: [...kept].sort((a, b) => b.date.getTime() - a.date.getTime()),
      olderHiddenCount: filtered.length - kept.length,
    };
  }, [journal, filterHorseId, freeTier.historyCutoff, horses]);

  // Repart d'une page à chaque changement de filtre (même pattern
  // « ajuster pendant le rendu » que syncedHorseParam ci-dessus).
  const [visibleCount, setVisibleCount] = useState(JOURNAL_PAGE_SIZE);
  const [pagedFilter, setPagedFilter] = useState(filterHorseId);
  if (pagedFilter !== filterHorseId) {
    setPagedFilter(filterHorseId);
    setVisibleCount(JOURNAL_PAGE_SIZE);
  }
  const visibleJournal = sortedJournal.slice(0, visibleCount);
  const hiddenCount = sortedJournal.length - visibleJournal.length;

  function horseName(horseId: string | null): string {
    return horses.find((h) => h.id === horseId)?.name ?? "?";
  }

  // Suppression immédiate + « Annuler » (cf. components/Toast.tsx).
  function confirmDeleteJournalEntry(entry: JournalEntry) {
    const removal = removeJournalEntryUndoable(entry.id);
    if (!removal) return;
    hapticTap();
    animateNextLayout();
    track("item_deleted", { kind: "journal", undoable: true });
    toast.showUndo(t("Entrée supprimée"), {
      commit: removal.commit,
      undo: () => {
        animateNextLayout();
        removal.undo();
        track("deletion_undone", { kind: "journal" });
      },
    });
  }

  // Même « + » que partout (cf. components/QuickAddSheet.tsx) : un souvenir
  // s'écrit ici, le reste s'ouvre là où vit son formulaire.
  function handleQuickAdd(option: QuickAddOption) {
    setQuickAddVisible(false);
    if (option === "journal") setShowJournalForm(true);
    else openQuickAddFromTab(option);
  }

  // Identité stable : saisir dans le formulaire ne redessine plus toutes
  // les cartes du Journal (cf. JournalRow, hooks/useStableCallbacks.ts).
  const journalHandlers = useStableCallbacks({
    onToggleExpand: (id: string) => setExpandedId((cur) => (cur === id ? null : id)),
    onDelete: (entry: JournalEntry) => confirmDeleteJournalEntry(entry),
    onEdit: (entry: JournalEntry) => startEditJournal(entry),
  });

  return (
    <>
    <Screen>
      <FadeInView>
        <BackToHorseChip />
        <ScreenTitle
          title={t("Journal")}
          subtitle={t("Le carnet de souvenirs de tes chevaux")}
          onAdd={showJournalForm ? undefined : () => setQuickAddVisible(true)}
          addLabel={t("Ajouter")}
        />
      </FadeInView>
      <TabTip tab="journal" />

      {horses.length > 1 ? (
        <FadeInView delay={40}>
          {/* Le Journal liste TOUS les chevaux, partagés compris : un cavalier
              en demi-pension y écrit et y relit ses souvenirs depuis
              l'origine. Le Planning, lui, s'en tient aux chevaux possédés
              (cf. horses/selectableHorses.ts) — d'où la liste passée en
              paramètre plutôt que lue dans le composant. */}
          {/* Même sélecteur que l'Accueil et le Planning : choisir un cheval
              en fait le cheval actif de l'app, « Tous » mêle l'écurie. Un
              cheval verrouillé se relit quand même (filtre seul, sans
              paywall) : ses souvenirs restent à lui. */}
          <HorseSwitcher
            allOption={{ selected: filterHorseId === null, onSelect: () => setFilterHorseId(null) }}
            selectedId={filterHorseId}
            onSelect={(id) => setFilterHorseId(id)}
            onLockedPress={(id) => setFilterHorseId(id)}
          />
        </FadeInView>
      ) : null}

      {/* Ouvert par le « + » du titre (ou « Modifier » sur une carte). Le
          cheval qui recevra l'entrée s'affiche dans le formulaire (« Pour
          X »), là où la question se pose, plutôt qu'en permanence sous la
          liste. */}
      <FormSheet visible={showJournalForm} title={editingJournalId ? t("Modifier le souvenir") : t("Souvenir")} kind={sheetKind({ journal: true, editing: !!editingJournalId })}>
        {showJournalForm ? (
          <JournalForm
            show={showJournalForm}
            form={journalForm}
            setForm={setJournalForm}
            editingJournalId={editingJournalId}
            saving={savingJournal}
            targetHorseName={editingJournalId ? null : targetHorse?.name ?? null}
            onOpen={() => setShowJournalForm(true)}
            onCancel={cancelJournalForm}
            onSubmit={handleSubmitJournalEntry}
            onPickPhoto={handlePickJournalPhoto}
          />
        ) : null}
      </FormSheet>

      {sortedJournal.length === 0 ? (
        <FadeInView delay={120}>
          <View className={`${CARD} items-center gap-3`}>
            <EmptyIllustration art="journal" />
            <Text className="text-center text-subhead text-muted">
              {filterHorse
                ? t("Aucun souvenir pour {name} pour l'instant.", { name: filterHorse.name })
                : t("Aucune entrée de journal pour l'instant.")}
            </Text>
            {!showJournalForm ? (
              <EmptyStateButton label={t("Ajouter un souvenir")} onPress={() => setShowJournalForm(true)} />
            ) : null}
          </View>
        </FadeInView>
      ) : (
        visibleJournal.map((entry, i) => (
          <FadeInView key={entry.id} delay={120 + i * 60}>
            {/* Titre de mois et nombre de souvenirs (charte Indigo Lin). */}
            {i === 0 || monthKey(visibleJournal[i - 1].date) !== monthKey(entry.date) ? (
              <View className={i === 0 ? "pb-2" : "pb-2 pt-4"}>
                <GroupLabel>{monthTitle(entry.date, sortedJournal)}</GroupLabel>
              </View>
            ) : null}
            <JournalRow
              entry={entry}
              badgeName={filterHorseId === null && horses.length > 1 ? horseName(entry.horseId) : null}
              expanded={expandedId === entry.id}
              readOnly={!rights.journal(entry)}
              handlers={journalHandlers}
            />
          </FadeInView>
        ))
      )}
      {sortedJournal.length > 0 && !showJournalForm ? (
        <TouchableOpacity
          accessibilityRole="button"
          onPress={() => setShowJournalForm(true)}
          activeOpacity={0.85}
          className="flex-row items-center justify-center gap-2 rounded-card border-2 border-dashed border-primary/40 p-4"
        >
          <MaterialCommunityIcons name="plus" size={20} color={colors.primary} />
          <Text className="text-subhead font-bold text-primary">{t("Ajouter un souvenir")}</Text>
        </TouchableOpacity>
      ) : null}
      {hiddenCount > 0 ? (
        <ShowMoreButton
          hidden={hiddenCount}
          label={
            hiddenCount === 1
              ? t("Afficher le souvenir plus ancien")
              : t("Afficher {v} souvenirs plus anciens", { v: Math.min(hiddenCount, JOURNAL_PAGE_SIZE) })
          }
          onPress={() => setVisibleCount((n) => n + JOURNAL_PAGE_SIZE)}
        />
      ) : null}
      {hiddenCount === 0 && olderHiddenCount > 0 ? (
        <OlderHistoryCard hiddenCount={olderHiddenCount} surface="journal" horseId={filterHorseId ?? undefined} />
      ) : null}
    </Screen>
    <PickerOverlaySlot />
    <QuickAddSheet visible={quickAddVisible} onClose={() => setQuickAddVisible(false)} onSelect={handleQuickAdd} />
    </>
  );
}

export default lazyTab(JournalScreen);

type JournalHandlers = {
  onToggleExpand: (id: string) => void;
  onDelete: (entry: JournalEntry) => void;
  onEdit: (entry: JournalEntry) => void;
};

/** Une carte du Journal, redessinée seulement quand SES données changent. */
const JournalRow = memo(function JournalRow({
  entry,
  badgeName,
  expanded,
  readOnly,
  handlers,
}: {
  entry: JournalEntry;
  badgeName: string | null;
  expanded: boolean;
  readOnly: boolean;
  handlers: JournalHandlers;
}) {
  const colors = useThemeColors();
  return (
    <View className="gap-2">
      {badgeName !== null ? <HorseNameBadge name={badgeName} /> : null}
      <SwipeableRow
        trailing={
          readOnly
            ? null
            : {
                label: t("Supprimer"),
                icon: "trash-can-outline",
                color: colors.danger,
                onPress: () => handlers.onDelete(entry),
              }
        }
      >
        <JournalCard
          entry={entry}
          expanded={expanded}
          onToggleExpand={() => handlers.onToggleExpand(entry.id)}
          onDelete={() => handlers.onDelete(entry)}
          onEdit={() => handlers.onEdit(entry)}
          readOnly={readOnly}
        />
      </SwipeableRow>
    </View>
  );
});
