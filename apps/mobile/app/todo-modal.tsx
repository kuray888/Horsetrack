import { useState } from "react";
import { ScrollView, TouchableOpacity, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { PrimaryButton } from "@/components/onboarding";
import { Field } from "@/components/Field";
import { DatePickerField } from "@/components/DatePickerField";
import { PickerOverlaySlot } from "@/components/PickerOverlay";
import { KeyboardAvoider } from "@/components/KeyboardAvoider";
import { ModalHeader } from "@/components/ModalHeader";
import { sameDay, useDiscardGuard } from "@/components/useDiscardGuard";
import { useToast } from "@/components/Toast";
import { useThemeColors } from "@/theme/ThemeProvider";
import { useSelectableHorses } from "@/horses/useSelectableHorses";
import { hapticSelection, hapticSuccess } from "@/lib/haptics";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";
import { TODO_TITLE_MAX, toggleHorse } from "@/todos/todosModel";
import { addTodo, deleteTodoUndoable, updateTodo, useTodos } from "@/todos/todosStore";

const INPUT = "rounded-field border border-border bg-surface p-4 text-body text-text";

function chipClass(selected: boolean): string {
  return `flex-row items-center gap-2 rounded-full border px-4 py-2 ${selected ? "border-primary bg-highlight" : "border-border bg-surface"}`;
}

function dayOffset(offset: number): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
}

/**
 * Nouvelle tâche ou tâche à modifier (`id`). `horseId` : cheval coché
 * d'avance (ouverture depuis sa fiche). Une tâche vise aucun, un, plusieurs
 * ou tous les chevaux, et se coche une fois pour tous.
 */
export default function TodoModal() {
  const { id, horseId } = useLocalSearchParams<{ id?: string; horseId?: string }>();
  const colors = useThemeColors();
  const toast = useToast();
  const todos = useTodos();
  const horses = useSelectableHorses();
  const editing = id ? todos.find((td) => td.id === id) : undefined;
  const order = horses.map((h) => h.id);

  const initialHorseIds = editing?.horseIds ?? (horseId && order.includes(horseId) ? [horseId] : []);
  const [title, setTitle] = useState(editing?.title ?? "");
  const [horseIds, setHorseIds] = useState<string[]>(initialHorseIds);
  const [dueDate, setDueDate] = useState<Date | null>(editing?.dueDate ?? null);

  const canSave = title.trim().length > 0;
  const dirty =
    title !== (editing?.title ?? "") ||
    horseIds.join(",") !== initialHorseIds.join(",") ||
    !sameDay(dueDate, editing?.dueDate ?? null);
  const { leave } = useDiscardGuard(dirty);

  const allSelected = horses.length > 1 && horses.every((h) => horseIds.includes(h.id));

  function submit() {
    if (!canSave) return;
    // Un cheval retiré de l'écurie entre-temps n'est pas gardé.
    const input = { title, horseIds: horseIds.filter((hid) => order.includes(hid)), dueDate };
    if (editing) updateTodo(editing.id, input);
    else {
      addTodo(input);
      track("todo_created", { horses: input.horseIds.length, dated: !!dueDate });
    }
    hapticSuccess();
    leave();
  }

  function remove() {
    if (!editing) return;
    const removal = deleteTodoUndoable(editing.id);
    if (!removal) return;
    leave(() => toast.showUndo(t("Tâche supprimée"), removal));
  }

  const quickDates: { label: string; date: Date | null }[] = [
    { label: t("Sans date"), date: null },
    { label: t("Aujourd'hui"), date: dayOffset(0) },
    { label: t("Demain"), date: dayOffset(1) },
  ];

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <KeyboardAvoider>
        <View className="px-5 pt-2">
          <ModalHeader title={editing ? t("Modifier la tâche") : t("Nouvelle tâche")} />
        </View>

        <ScrollView contentContainerClassName="gap-6 px-5 pt-6 pb-4" showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <Field label={t("À faire")}>
            <TextInput
              className={INPUT}
              placeholder={t("Ex : commander le foin, rappeler le maréchal")}
              value={title}
              onChangeText={setTitle}
              maxLength={TODO_TITLE_MAX}
              autoCapitalize="sentences"
              autoFocus={!editing}
              returnKeyType="done"
              onSubmitEditing={submit}
            />
          </Field>

          {horses.length > 0 ? (
            <Field label={t("Pour quel(s) cheval(aux) ? (facultatif)")}>
              <View className="flex-row flex-wrap gap-2">
                {horses.length > 1 ? (
                  <TouchableOpacity
                    onPress={() => {
                      hapticSelection();
                      setHorseIds(allSelected ? [] : order);
                    }}
                    activeOpacity={0.8}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: allSelected }}
                    className={chipClass(allSelected)}
                  >
                    <Text className={`text-footnote font-semibold ${allSelected ? "text-primary" : "text-text"}`}>{t("Tous")}</Text>
                  </TouchableOpacity>
                ) : null}
                {horses.map((h) => {
                  const selected = horseIds.includes(h.id);
                  return (
                    <TouchableOpacity
                      key={h.id}
                      onPress={() => {
                        hapticSelection();
                        setHorseIds((ids) => toggleHorse(ids, h.id, order));
                      }}
                      activeOpacity={0.8}
                      accessibilityRole="checkbox"
                      accessibilityLabel={h.name}
                      accessibilityState={{ checked: selected }}
                      className={chipClass(selected)}
                    >
                      <MaterialCommunityIcons
                        name={selected ? "check-circle" : "circle-outline"}
                        size={16}
                        color={selected ? colors.primary : colors.textMuted}
                        accessibilityElementsHidden
                      />
                      <Text className={`text-footnote font-semibold ${selected ? "text-primary" : "text-text"}`}>{h.name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Text className="text-footnote text-muted">
                {horseIds.length === 0
                  ? t("Aucun cheval coché : la tâche est pour toi.")
                  : horseIds.length > 1
                    ? t("Une seule tâche pour tous les chevaux cochés : tu la coches une fois.")
                    : null}
              </Text>
            </Field>
          ) : null}

          <Field label={t("Pour quand ?")}>
            <View className="flex-row flex-wrap gap-2">
              {quickDates.map((q) => {
                const selected = sameDay(dueDate, q.date);
                return (
                  <TouchableOpacity
                    key={q.label}
                    onPress={() => {
                      hapticSelection();
                      setDueDate(q.date);
                    }}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    className={chipClass(selected)}
                  >
                    <Text className={`text-footnote font-semibold ${selected ? "text-primary" : "text-text"}`}>{q.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Field>
          <DatePickerField label={t("Ou une autre date")} value={dueDate} onChange={setDueDate} />

          {editing ? (
            <TouchableOpacity onPress={remove} activeOpacity={0.7} accessibilityRole="button" className="min-h-[44px] items-center justify-center">
              <Text className="text-footnote font-semibold text-danger">{t("Supprimer la tâche")}</Text>
            </TouchableOpacity>
          ) : null}
        </ScrollView>

        <View className="px-5 pb-2 pt-3">
          <PrimaryButton label={editing ? t("Enregistrer") : t("Ajouter")} disabled={!canSave} onPress={submit} />
        </View>
        <PickerOverlaySlot />
      </KeyboardAvoider>
    </SafeAreaView>
  );
}
