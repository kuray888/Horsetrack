import { memo, useMemo, useState, type ComponentProps } from "react";
import { sheetKind } from "@/lib/formSession";
import { useStableCallbacks } from "@/hooks/useStableCallbacks";
import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { router, useLocalSearchParams } from "expo-router";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { Screen } from "@/components/Screen";
import { FadeInView } from "@/components/FadeInView";
import { LIST_PAGE_SIZE, ShowMoreButton } from "@/components/ShowMoreButton";
import { PickerOverlaySlot } from "@/components/PickerOverlay";
import { Locked } from "@/components/Locked";
import { colors } from "@/theme/colors";
import { useHorses } from "@/horses/store";
import { useSubscription } from "@/subscription/store";
import { useAgenda, type Appointment, type Expense, type ExpenseCategory } from "@/agenda/store";
import {
  EXPENSE_META,
  formatAmount,
  suggestedAppointmentFor as findSuggestedAppointment,
} from "@/agenda/meta";
import { BudgetExportCard } from "@/budget/components/BudgetExportCard";
import { ExpenseForm } from "@/agenda/components/ExpenseForm";
import { ExpenseCard } from "@/agenda/components/ExpenseCard";
import { useExpenseForm } from "@/agenda/hooks/useExpenseForm";
import { t, LOCALE } from "@/i18n";
import { FormSheet } from "@/components/FormSheet";
import { useHorseDetails } from "@/extras/store";
import { netMonthlyCost } from "@/extras/model";
import { budgetMonthLabels } from "@/budget/monthLabel";
import { can, roleOf } from "@/lib/permissions";
import { useToast } from "@/components/Toast";
import { hapticTap } from "@/lib/haptics";
import { animateNextLayout } from "@/lib/motion";
import { track } from "@/lib/analytics";
import { SubScreenHeader } from "@/components/SubScreenHeader";

const CARD = "rounded-card bg-surface p-5 shadow-card";

/**
 * Budget d'UN cheval — « combien me coûte réellement mon cheval ? ». Reprend
 * la section « finances » de l'ancien écran Agenda sans rien changer aux
 * calculs : totaux payé/à régler, mois et année en cours, répartition par
 * catégorie, historique des six derniers mois, et la liste des dépenses.
 *
 * Vit ici pour la même raison que le coffre-fort de documents (cf.
 * app/horse/[id]/documents.tsx) : la fiche cheval annonçait déjà un module
 * « Budget » qui renvoyait vers un écran sorti de la barre d'onglets.
 */
export default function HorseBudgetScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { horses } = useHorses();
  const { isActiveOrTrialing } = useSubscription();
  const {
    appointments,
    documents,
    expenses,
    addExpense,
    updateExpense,
    removeExpenseUndoable,
    toggleExpensePaid,
    addDocument,
    linkExpenseDocument,
  } = useAgenda();
  const toast = useToast();

  const horse = horses.find((h) => h.id === id);
  const horseId = horse?.id ?? null;
  // Calculés ici et non dans le retour anticipé plus bas : là, le React
  // Compiler renonçait à mémoïser l'écran.
  const canSeeBudget = can(roleOf(horse?.sharedRole, horse?.sharedFullAccess), "manage_expenses");
  const budgetLockedText = t("Le budget de {name} est visible par son propriétaire et le gérant de l'écurie.", {
    name: horse?.name ?? "",
  });
  const partnership = useHorseDetails(id)?.partnership ?? null;

  // Mémoïsés (cf. audit perf du 2026-09-09, repris tel quel de l'écran
  // Agenda) : sans ça, taper dans le formulaire de dépense recalculait tout
  // le budget à chaque frappe.
  const sortedExpenses = useMemo(
    () => expenses.filter((e) => e.horseId === horseId).sort((a, b) => b.date.getTime() - a.date.getTime()),
    [expenses, horseId]
  );
  // Dépenses affichées par pages : pension, maréchal, véto… une écurie en
  // accumule plus d'une centaine par an.
  const [visibleCount, setVisibleCount] = useState(LIST_PAGE_SIZE);
  const visibleExpenses = sortedExpenses.slice(0, visibleCount);
  const hiddenCount = sortedExpenses.length - visibleExpenses.length;
  const horseAppointments = useMemo(
    () => appointments.filter((a) => a.horseId === horseId),
    [appointments, horseId]
  );

  // Toutes les dépenses sont en EUR (cf. Expense.currency) — un total
  // multi-devises n'aurait pas de sens sans conversion, hors scope.
  const totalExpenses = useMemo(() => sortedExpenses.reduce((sum, e) => sum + e.amount, 0), [sortedExpenses]);
  // Statut payé/à régler Premium (cf. Expense.isPaid) — en gratuit, tout
  // reste « à régler » faute de pouvoir basculer le statut.
  const paidExpenses = useMemo(
    () => sortedExpenses.filter((e) => e.isPaid).reduce((sum, e) => sum + e.amount, 0),
    [sortedExpenses]
  );
  const pendingExpenses = totalExpenses - paidExpenses;

  const now = useMemo(() => new Date(), []);
  const monthTotal = useMemo(
    () =>
      sortedExpenses
        .filter((e) => e.date.getFullYear() === now.getFullYear() && e.date.getMonth() === now.getMonth())
        .reduce((sum, e) => sum + e.amount, 0),
    [sortedExpenses, now]
  );
  const yearTotal = useMemo(
    () => sortedExpenses.filter((e) => e.date.getFullYear() === now.getFullYear()).reduce((sum, e) => sum + e.amount, 0),
    [sortedExpenses, now]
  );
  const categoryBreakdown = useMemo(
    () =>
      (Object.keys(EXPENSE_META) as ExpenseCategory[])
        .map((category) => ({
          category,
          total: sortedExpenses.filter((e) => e.category === category).reduce((sum, e) => sum + e.amount, 0),
        }))
        .filter((c) => c.total > 0)
        .sort((a, b) => b.total - a.total),
    [sortedExpenses]
  );
  // 6 derniers mois (mois courant inclus), le plus récent en premier — pas de
  // graphique, juste une liste lisible (cf. principe « présentation simple »).
  const monthlyHistory = useMemo(
    () =>
      Array.from({ length: 6 }, (_, i) => {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const total = sortedExpenses
          .filter((e) => e.date.getFullYear() === d.getFullYear() && e.date.getMonth() === d.getMonth())
          .reduce((sum, e) => sum + e.amount, 0);
        return {
          key: `${d.getFullYear()}-${d.getMonth()}`,
          ...(() => {
            const l = budgetMonthLabels(d, LOCALE);
            return { label: l.short, fullLabel: l.full };
          })(),
          total,
        };
      }),
    [sortedExpenses, now]
  );

  const {
    showExpenseForm,
    setShowExpenseForm,
    expenseForm,
    setExpenseForm,
    editingExpenseId,
    startEditExpense,
    cancelExpenseForm,
    handleSubmitExpense,
    handlePickExpensePhoto,
    handleAttachReceipt,
  } = useExpenseForm({
    addExpense,
    updateExpense,
    addDocument,
    linkExpenseDocument,
    isActiveOrTrialing,
    // Écran cadré sur un cheval précis, qui ne change pas le cheval actif :
    // la dépense doit viser CE cheval explicitement. Pas de
    // `selectableHorses` : proposer d'en viser un autre depuis le budget
    // d'un cheval n'aurait pas de sens (même règle que la fiche santé).
    horse: horse ?? null,
  });

  // Dépenses réservées au propriétaire et au gérant (la base ne les envoie
  // même pas aux autres, cf. rls.sql) : un lien direct ne doit pas montrer un
  // budget vide comme si le cheval ne coûtait rien.
  // Identité stable : saisir dans le formulaire de dépense ne redessine plus
  // toute la liste (cf. ExpenseRow, hooks/useStableCallbacks.ts).
  const expenseHandlers = useStableCallbacks({
    onDelete: (e: Expense) => confirmDeleteExpense(e),
    onEdit: (e: Expense) => startEditExpense(e),
    onTogglePaid: (e: Expense) => toggleExpensePaid(e.id),
    onAttachReceipt: (e: Expense) => handleAttachReceipt(e),
    onRemoveReceipt: (e: Expense) => linkExpenseDocument(e.id, null),
  });

  if (!horse || !canSeeBudget) {
    return (
      <Screen>
        <FadeInView>
          <View className={`${CARD} items-center gap-2`}>
            <MaterialCommunityIcons name={horse ? "lock-outline" : "horse-variant"} size={28} color={colors.textMuted} />
            <Text className="text-center text-subhead text-muted">
              {horse
                ? budgetLockedText
                : t("Ce cheval est introuvable.")}
            </Text>
            {horse ? (
              <TouchableOpacity onPress={() => router.back()} hitSlop={12} accessibilityRole="button">
                <Text className="text-subhead font-semibold text-link">{t("Retour")}</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </FadeInView>
      </Screen>
    );
  }

  /** Rapprochement proposé à la saisie : le rendez-vous le plus récent du
   * même type pour CE cheval. Jamais lié automatiquement — l'utilisateur
   * choisit (cf. ExpenseForm). */
  function suggestedAppointmentFor(category: ExpenseCategory): Appointment | null {
    return findSuggestedAppointment(horseAppointments, category);
  }

  // Suppression immédiate + « Annuler » (cf. components/Toast.tsx).
  function confirmDeleteExpense(expense: Expense) {
    const removal = removeExpenseUndoable(expense.id);
    if (!removal) return;
    hapticTap();
    animateNextLayout();
    track("item_deleted", { kind: "expense", undoable: true });
    toast.showUndo(t("Dépense supprimée"), {
      commit: removal.commit,
      undo: () => {
        animateNextLayout();
        removal.undo();
        track("deletion_undone", { kind: "expense" });
      },
    });
  }

  const historyMax = Math.max(...monthlyHistory.map((m) => m.total), 1);


  return (
    <>
      <Screen>
        <FadeInView>
          <SubScreenHeader title={t("Budget")} subtitle={horse.name} />
        </FadeInView>

        {sortedExpenses.length > 0 ? (
          <>
            <FadeInView delay={40}>
              <Locked message={t("Vois où part ton budget, poste par poste")} placement="budget" feature="budget_breakdown">
                <View className={`${CARD} gap-4`}>
                  <View className="flex-row items-center justify-between">
                    <View className="gap-1">
                      {/* Le chiffre qu'on vient chercher : en tête, en grand. */}
                      <Text className="text-footnote font-semibold uppercase tracking-wide text-muted">{t("Ce mois-ci")}</Text>
                      <Text className="text-title1 font-display text-text" style={{ fontVariant: ["tabular-nums"] }}>{formatAmount(monthTotal, "EUR")}</Text>
                    </View>
                    <View className="items-end gap-1">
                      <Text className="text-footnote font-semibold uppercase tracking-wide text-muted">{t("Cette année")}</Text>
                      <Text className="text-body font-display text-text" style={{ fontVariant: ["tabular-nums"] }}>{formatAmount(yearTotal, "EUR")}</Text>
                    </View>
                  </View>
                  {/* Demi-pension (cf. horse/[id]/demi-pension.tsx) : sa
                      participation mensuelle vient en déduction. */}
                  {partnership && partnership.monthlyFee !== null ? (
                    <View className="gap-1 border-t border-border pt-3">
                      <View className="flex-row justify-between">
                        <Text className="text-subhead text-muted">
                          {t("Participation de {name}", { name: partnership.riderName.trim() || t("la demi-pension") })}
                        </Text>
                        <Text className="text-subhead font-semibold text-success">−{formatAmount(partnership.monthlyFee, "EUR")}</Text>
                      </View>
                      <View className="flex-row justify-between">
                        <Text className="text-subhead font-semibold text-text">{t("Reste à ta charge ce mois-ci")}</Text>
                        <Text className="text-subhead font-bold text-text">{formatAmount(netMonthlyCost(monthTotal, partnership), "EUR")}</Text>
                      </View>
                    </View>
                  ) : null}

                  {categoryBreakdown.length > 0 ? (
                    <View className="gap-2 border-t border-border pt-3">
                      <Text className="text-footnote font-bold uppercase tracking-wide text-link">{t("Par catégorie")}</Text>
                      {categoryBreakdown.map(({ category, total }) => {
                        const meta = EXPENSE_META[category];
                        const pct = totalExpenses > 0 ? Math.round((total / totalExpenses) * 100) : 0;
                        return (
                          <View key={category} className="flex-row items-center gap-3">
                            <View className={`h-8 w-8 items-center justify-center rounded-full ${meta.chip}`}>
                              <MaterialCommunityIcons name={meta.icon.name} size={16} color={meta.icon.color} />
                            </View>
                            <Text className="flex-1 text-subhead text-text">{meta.label}</Text>
                            <Text className="text-footnote text-muted">{pct}%</Text>
                            <Text className="w-20 text-right text-subhead font-bold text-text" style={{ fontVariant: ["tabular-nums"] }}>
                              {formatAmount(total, "EUR")}
                            </Text>
                          </View>
                        );
                      })}
                    </View>
                  ) : null}

                  <View className="gap-2 border-t border-border pt-3">
                    <Text className="text-footnote font-bold uppercase tracking-wide text-link">{t("Historique mensuel")}</Text>
                    {/* Barres à l'échelle du mois le plus cher : la tendance se lit
                        d'un coup d'œil, le montant reste écrit à côté. */}
                    {monthlyHistory.map(({ key, label, fullLabel, total }) => {
                      return (
                        <View
                          key={key}
                          className="flex-row items-center gap-3"
                          accessible
                          accessibilityLabel={`${fullLabel} ${formatAmount(total, "EUR")}`}
                        >
                          <Text className="w-20 text-subhead text-muted" numberOfLines={1}>
                            {label}
                          </Text>
                          <View className="h-2 flex-1 overflow-hidden rounded-full bg-border">
                            <View className="h-2 rounded-full bg-primary" style={{ width: `${Math.round((total / historyMax) * 100)}%` }} />
                          </View>
                          <Text className="w-20 text-right text-subhead font-semibold text-text" style={{ fontVariant: ["tabular-nums"] }}>
                            {formatAmount(total, "EUR")}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                </View>
              </Locked>
            </FadeInView>

            <FadeInView delay={60}>
              <Locked message={t("Vois d'un coup d'œil ce qui est payé et ce qui reste à régler")} placement="budget" feature="budget_paid_status">
                <View className={`${CARD} flex-row items-center justify-between`}>
                  <View className="items-center gap-1">
                    <Text className="text-footnote font-semibold uppercase tracking-wide text-muted">{t("Total")}</Text>
                    <Text className="text-body font-display text-text" style={{ fontVariant: ["tabular-nums"] }}>{formatAmount(totalExpenses, "EUR")}</Text>
                  </View>
                  <View className="items-center gap-1">
                    <Text className="text-footnote font-semibold uppercase tracking-wide text-muted">{t("Payé")}</Text>
                    <Text className="text-body font-display text-success" style={{ fontVariant: ["tabular-nums"] }}>{formatAmount(paidExpenses, "EUR")}</Text>
                  </View>
                  <View className="items-center gap-1">
                    <Text className="text-footnote font-semibold uppercase tracking-wide text-muted">{t("À payer")}</Text>
                    {/* Rouge seulement s'il reste vraiment quelque chose à régler. */}
                    <Text className={`text-body font-display ${pendingExpenses > 0 ? "text-danger" : "text-muted"}`} style={{ fontVariant: ["tabular-nums"] }}>
                      {formatAmount(pendingExpenses, "EUR")}
                    </Text>
                  </View>
                </View>
              </Locked>
            </FadeInView>
          </>
        ) : null}

        <FadeInView delay={80}>
          <ExpenseForm
            show={false}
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
          <FormSheet visible={showExpenseForm} title={editingExpenseId ? t("Modifier la dépense") : t("Dépense")} kind={sheetKind({ expense: true, editing: !!editingExpenseId })}>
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
          </FormSheet>
        </FadeInView>

        {sortedExpenses.length === 0 ? (
          <FadeInView delay={120}>
            <View className={`${CARD} items-center gap-2`}>
              <View className="h-12 w-12 items-center justify-center rounded-full bg-border">
                <MaterialCommunityIcons name="wallet-outline" size={24} color={colors.textMuted} />
              </View>
              <Text className="text-center text-subhead text-muted">
                {t("Aucune dépense pour l'instant. Pension, maréchal, véto : les noter ici permet de voir ce que coûte vraiment un mois.")}
              </Text>
              {!showExpenseForm ? (
                <TouchableOpacity accessibilityRole="button" onPress={() => setShowExpenseForm(true)} activeOpacity={0.7}>
                  <Text className="text-subhead font-semibold text-link">{t("Ajouter une dépense")}</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </FadeInView>
        ) : (
          visibleExpenses.map((expense, i) => (
            <FadeInView key={expense.id} delay={120 + i * 60}>
              <ExpenseRow
                expense={expense}
                linkedAppointment={horseAppointments.find((a) => a.id === expense.appointmentId) ?? null}
                linkedDocument={documents.find((d) => d.id === expense.documentId) ?? null}
                handlers={expenseHandlers}
              />
            </FadeInView>
          ))
        )}
        {hiddenCount > 0 ? (
          <ShowMoreButton
            hidden={hiddenCount}
            label={t("Afficher {v} dépenses plus anciennes", { v: Math.min(hiddenCount, LIST_PAGE_SIZE) })}
            onPress={() => setVisibleCount((n) => n + LIST_PAGE_SIZE)}
          />
        ) : null}
        {/* Export : action ponctuelle, sous la liste plutôt qu'avant les chiffres. */}
        {sortedExpenses.length > 0 && !showExpenseForm ? (
          <FadeInView delay={140}>
            <BudgetExportCard horseName={horse.name} expenses={sortedExpenses} />
          </FadeInView>
        ) : null}
      </Screen>
      <PickerOverlaySlot />
    </>
  );
}

type ExpenseHandlers = {
  onDelete: (e: Expense) => void;
  onEdit: (e: Expense) => void;
  onTogglePaid: (e: Expense) => void;
  onAttachReceipt: (e: Expense) => void;
  onRemoveReceipt: (e: Expense) => void;
};

/** Une dépense de la liste, redessinée seulement quand SES données changent. */
const ExpenseRow = memo(function ExpenseRow({
  expense,
  linkedAppointment,
  linkedDocument,
  handlers,
}: {
  expense: Expense;
  linkedAppointment: ComponentProps<typeof ExpenseCard>["linkedAppointment"];
  linkedDocument: ComponentProps<typeof ExpenseCard>["linkedDocument"];
  handlers: ExpenseHandlers;
}) {
  return (
    <ExpenseCard
      expense={expense}
      linkedAppointment={linkedAppointment}
      linkedDocument={linkedDocument}
      onDelete={() => handlers.onDelete(expense)}
      onEdit={() => handlers.onEdit(expense)}
      onTogglePaid={() => handlers.onTogglePaid(expense)}
      onAttachReceipt={() => handlers.onAttachReceipt(expense)}
      onRemoveReceipt={() => handlers.onRemoveReceipt(expense)}
    />
  );
});
