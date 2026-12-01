import { useState } from "react";
import { IconChip } from "@/components/IconChip";
import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { colors } from "@/theme/colors";
import { formatDate } from "@/lib/dateFormat";
import { Locked } from "@/components/Locked";
import type { Appointment, Doc, Expense } from "@/agenda/store";
import { EXPENSE_META, formatAmount } from "@/agenda/meta";
import { t } from "@/i18n";

const CARD = "rounded-card bg-surface p-5 shadow-card";

export function ExpenseCard({
  expense,
  linkedAppointment,
  linkedDocument,
  onDelete,
  onEdit,
  onTogglePaid,
  onAttachReceipt,
  onRemoveReceipt,
}: {
  expense: Expense;
  linkedAppointment: Appointment | null;
  linkedDocument: Doc | null;
  onDelete: () => void;
  onEdit: () => void;
  onTogglePaid: () => void;
  onAttachReceipt: () => void;
  onRemoveReceipt: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const meta = EXPENSE_META[expense.category];
  return (
    // Seul l'en-tête déplie la carte : une carte entière bouton regroupait tout
    // pour VoiceOver, qui n'atteignait plus Modifier, Supprimer ni Marquer payée.
    <View className={CARD}>
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => setExpanded((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        className="flex-row items-center gap-3"
      >
        <IconChip name={meta.icon.name} color={meta.icon.color} size={44} />
        <View className="flex-1 gap-0.5">
          <Text className="text-body font-bold text-text">{meta.label}</Text>
          <Text className="text-subhead text-muted">{formatDate(expense.date)}</Text>
        </View>
        <View className="items-end gap-0.5">
          <Text className="text-body font-extrabold text-text">{formatAmount(expense.amount, expense.currency)}</Text>
          <Text className={`text-footnote font-semibold ${expense.isPaid ? "text-success" : "text-muted"}`}>
            {expense.isPaid ? t("Payé") : t("À régler")}
          </Text>
        </View>
      </TouchableOpacity>

      {expanded ? (
        <View className="mt-4 gap-2 border-t border-border pt-4">
          {expense.notes ? <Text className="text-subhead text-muted">{expense.notes}</Text> : null}
          {linkedAppointment ? (
            <View className="flex-row items-center gap-2">
              <MaterialCommunityIcons name="link-variant" size={16} color={colors.textMuted} />
              <Text className="text-subhead text-text">
                {t("Lié à ")}{linkedAppointment.title} ({formatDate(linkedAppointment.date)})
              </Text>
            </View>
          ) : null}
          {expense.documentId ? (
            linkedDocument ? (
              <View className="flex-row items-center justify-between gap-2">
                <View className="flex-1 flex-row items-center gap-2">
                  <MaterialCommunityIcons name="receipt" size={16} color={colors.textMuted} />
                  <Text className="text-subhead text-text">{t("Reçu : ")}{linkedDocument.name}</Text>
                </View>
                <TouchableOpacity onPress={onRemoveReceipt} hitSlop={8} activeOpacity={0.7} accessibilityRole="button">
                  <Text className="text-subhead font-semibold text-danger">{t("Retirer")}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View className="flex-row items-center gap-2">
                <MaterialCommunityIcons name="lock-outline" size={16} color={colors.textMuted} />
                <Text className="text-subhead text-muted">{t("Reçu non disponible")}</Text>
              </View>
            )
          ) : (
            <Locked message={t("Joins la facture à cette dépense pour la retrouver en deux secondes")} placement="vault" feature="expense_invoice">
              <TouchableOpacity onPress={onAttachReceipt} activeOpacity={0.7} className="flex-row items-center gap-2" accessibilityRole="button">
                <MaterialCommunityIcons name="paperclip" size={16} color={colors.accent} />
                <Text className="text-subhead font-semibold text-link">{t("Joindre une facture")}</Text>
              </TouchableOpacity>
            </Locked>
          )}
          <Locked message={t("Suis ce qui est payé et ce qui reste à régler")} placement="budget" feature="expense_paid_status">
            <TouchableOpacity onPress={onTogglePaid} activeOpacity={0.7} className="mt-1" accessibilityRole="button">
              <Text className="text-subhead font-semibold text-link">
                {expense.isPaid ? t("Marquer à régler") : t("Marquer payée")}
              </Text>
            </TouchableOpacity>
          </Locked>
          <View className="mt-1 flex-row items-center gap-4">
            <TouchableOpacity
              onPress={() => {
                setExpanded(false);
                onEdit();
              }}
              activeOpacity={0.7}
              accessibilityRole="button"
            >
              <Text className="text-subhead font-semibold text-link">{t("Modifier")}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={onDelete} activeOpacity={0.7} accessibilityRole="button">
              <Text className="text-subhead font-semibold text-danger">{t("Supprimer cette dépense")}</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}
    </View>
  );
}
