import { useMemo, useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { Screen } from "@/components/Screen";
import { FadeInView } from "@/components/FadeInView";
import { SubScreenHeader } from "@/components/SubScreenHeader";
import { GroupLabel } from "@/components/SectionHeader";
import { EmptyStateButton } from "@/components/EmptyStateButton";
import { ListSkeleton } from "@/components/Skeleton";
import { LIST_PAGE_SIZE, ShowMoreButton } from "@/components/ShowMoreButton";
import { useThemeColors } from "@/theme/ThemeProvider";
import { useHorses } from "@/horses/store";
import { t } from "@/i18n";
import { visibleTodos } from "@/todos/todosModel";
import { useTodos, useTodosLoaded } from "@/todos/todosStore";
import { TodoRow } from "@/todos/components/TodoRow";
import { hapticTap } from "@/lib/haptics";

const CARD = "rounded-card bg-surface px-4 py-2 shadow-card";

/**
 * Toutes les tâches (ou celles d'un cheval, `horseId`) : à faire, par pages,
 * puis celles cochées ces 7 derniers jours.
 */
export default function TodoListScreen() {
  const { horseId } = useLocalSearchParams<{ horseId?: string }>();
  const colors = useThemeColors();
  const todos = useTodos();
  const loaded = useTodosLoaded();
  const { horses } = useHorses();
  const [shown, setShown] = useState(LIST_PAGE_SIZE);
  const now = new Date();
  const known = useMemo(() => new Set(horses.map((h) => h.id)), [horses]);
  const { open, done } = visibleTodos(todos, known, now, horseId);
  const horse = horseId ? horses.find((h) => h.id === horseId) : undefined;

  const add = () => router.push({ pathname: "/todo-modal", params: horseId ? { horseId } : {} });

  return (
    <Screen>
      <FadeInView>
        <SubScreenHeader
          title={t("À faire")}
          subtitle={horse ? horse.name : null}
          right={
            <TouchableOpacity
              onPress={() => {
                hapticTap();
                add();
              }}
              accessibilityRole="button"
              accessibilityLabel={t("Ajouter une tâche")}
              className="h-11 w-11 items-center justify-center"
            >
              <MaterialCommunityIcons name="plus" size={24} color={colors.primary} />
            </TouchableOpacity>
          }
        />
      </FadeInView>

      {!loaded ? (
        <ListSkeleton rows={4} />
      ) : open.length === 0 && done.length === 0 ? (
        <FadeInView delay={60}>
          <View className="items-center gap-4 rounded-card bg-surface p-5 shadow-card">
            <MaterialCommunityIcons name="checkbox-marked-circle-outline" size={28} color={colors.textMuted} />
            <Text className="text-center text-subhead text-muted">
              {t("Rien à faire pour l'instant. Une tâche peut viser un cheval, plusieurs, ou personne : elle est alors pour toi.")}
            </Text>
            <EmptyStateButton label={t("Ajouter une tâche")} onPress={add} />
          </View>
        </FadeInView>
      ) : (
        <>
          {open.length > 0 ? (
            <FadeInView delay={60}>
              <View className={CARD}>
                {open.slice(0, shown).map((todo) => (
                  <TodoRow key={todo.id} todo={todo} horses={horses} now={now} showHorses={!horseId || todo.horseIds.length > 1} />
                ))}
              </View>
              {open.length > shown ? (
                <View className="mt-2">
                  <ShowMoreButton hidden={open.length - shown} label={t("Afficher la suite")} onPress={() => setShown((n) => n + LIST_PAGE_SIZE)} />
                </View>
              ) : null}
            </FadeInView>
          ) : (
            <Text className="text-subhead text-muted">{t("Tout est fait.")}</Text>
          )}

          {done.length > 0 ? (
            <FadeInView delay={100}>
              <View className="gap-2">
                <GroupLabel>{t("Fait ces 7 derniers jours")}</GroupLabel>
                <View className={CARD}>
                  {done.map((todo) => (
                    <TodoRow key={todo.id} todo={todo} horses={horses} now={now} showHorses={!horseId || todo.horseIds.length > 1} />
                  ))}
                </View>
              </View>
            </FadeInView>
          ) : null}
        </>
      )}
    </Screen>
  );
}
