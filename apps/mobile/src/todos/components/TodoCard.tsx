import { useMemo } from "react";
import { TouchableOpacity, View } from "react-native";
import { Text } from "@/components/AppText";
import { router } from "expo-router";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { SectionHeader } from "@/components/SectionHeader";
import { Skeleton } from "@/components/Skeleton";
import { useThemeColors } from "@/theme/ThemeProvider";
import { useHorses } from "@/horses/store";
import { t } from "@/i18n";
import { visibleTodos } from "@/todos/todosModel";
import { useTodos, useTodosLoaded } from "@/todos/todosStore";
import { DraggableTodoList } from "@/todos/components/DraggableTodoList";

const PREVIEW = 3;

/**
 * « À faire » sur l'Accueil (toutes les tâches) ou dans la fiche d'un cheval
 * (`horseId` : celles qui le visent). Les 3 prochaines, puis « Voir tout ».
 * Vide : une phrase et le bouton pour ajouter la première.
 */
export function TodoCard({ horseId, horseName }: { horseId?: string; horseName?: string }) {
  const colors = useThemeColors();
  const todos = useTodos();
  const loaded = useTodosLoaded();
  const { horses } = useHorses();
  const now = new Date();
  const dayKey = now.toDateString();
  const known = useMemo(() => new Set(horses.map((h) => h.id)), [horses]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- recalculé au changement de jour
  const { open, done } = useMemo(() => visibleTodos(todos, known, new Date(), horseId), [todos, known, horseId, dayKey]);
  const preview = open.slice(0, PREVIEW);

  const add = () => router.push({ pathname: "/todo-modal", params: horseId ? { horseId } : {} });
  const seeAll = () => router.push({ pathname: "/a-faire", params: horseId ? { horseId } : {} });

  return (
    <View className="gap-2 rounded-card border border-border bg-surface p-5 shadow-card">
      <SectionHeader
        title={t("À faire")}
        action={
          // L'écran complet montre aussi les tâches cochées : accessible dès
          // qu'il y a quelque chose à y voir.
          open.length + done.length > 0
            ? { label: open.length > PREVIEW ? t("Voir tout ({n})", { n: open.length }) : t("Voir tout"), onPress: seeAll }
            : undefined
        }
      />
      {!loaded ? (
        <View className="gap-2">
          <Skeleton width="100%" height={20} />
          <Skeleton height={20} width="70%" />
        </View>
      ) : preview.length === 0 ? (
        <View className="gap-3">
          <Text className="text-subhead text-muted">
            {horseName
              ? t("Rien à faire pour {name}. Note ici ce qu'il ne faut pas oublier.", { name: horseName })
              : t("Note ce qu'il ne faut pas oublier : pour un cheval, pour plusieurs, ou pour toi.")}
          </Text>
          <TouchableOpacity
            onPress={add}
            activeOpacity={0.8}
            accessibilityRole="button"
            className="flex-row items-center justify-center gap-2 rounded-card border border-dashed border-primary p-4"
          >
            <MaterialCommunityIcons name="plus" size={20} color={colors.primary} />
            <Text className="text-body font-semibold text-primary">{t("Ajouter une tâche")}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View>
          {/* Même geste que l'écran À faire : appui long pour déplacer,
              balayer pour cocher ou supprimer. */}
          <DraggableTodoList
            todos={preview}
            horses={horses}
            now={now}
            showHorses={(todo) => !horseId || todo.horseIds.length > 1}
          />
          <TouchableOpacity onPress={add} activeOpacity={0.7} accessibilityRole="button" className="min-h-[44px] flex-row items-center gap-2">
            <MaterialCommunityIcons name="plus" size={20} color={colors.primary} />
            <Text className="text-footnote font-semibold text-link">{t("Ajouter une tâche")}</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}
