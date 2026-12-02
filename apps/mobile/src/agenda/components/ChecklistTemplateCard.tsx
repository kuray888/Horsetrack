import { useState } from "react";
import { Alert, TouchableOpacity, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { MaterialCommunityIcons } from "@/components/ThemedIcon";
import { colors } from "@/theme/colors";
import {
  DEFAULT_CHECKLIST_LABELS,
  MAX_CHECKLIST_ITEMS,
  moveChecklistItemTo,
  normalizeChecklistLabels,
} from "@/agenda/checklistTemplate";
import { ReorderableList } from "@/components/ReorderableList";
import { t } from "@/i18n";

const CARD = "rounded-card bg-surface p-5 shadow-card";
const INPUT = "rounded-field border border-border bg-surface px-3 py-3 text-subhead text-text";

/** Ligne de la liste en cours de modification : une clé stable, pour que
 * la ligne qu'on fait glisser reste la même pendant le geste. */
type DraftItem = { key: string; label: string };
let nextKey = 0;
const toDraft = (labels: readonly string[]): DraftItem[] => labels.map((label) => ({ key: `d${nextKey++}`, label }));

/** Checklist type des concours : on la règle une fois, et « Enregistrer »
 * l'applique à TOUS les concours à venir (cf. saveChecklistTemplate dans
 * agenda/store.tsx) — ceux qu'on créera ensuite partent de la même liste.
 *
 * Chaque concours garde sa propre copie, cochable et modifiable
 * individuellement depuis sa carte : ce qu'on coche pour un concours ne bouge
 * jamais la liste type. */
export function ChecklistTemplateCard({
  template,
  onSave,
}: {
  template: string[];
  /** Renvoie le nombre de concours à venir mis à jour. */
  onSave: (labels: string[]) => number;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<DraftItem[]>(() => toDraft(template));
  const [newLabel, setNewLabel] = useState("");

  function startEditing() {
    setDraft(toDraft(template));
    setNewLabel("");
    setEditing(true);
  }

  function addItem() {
    const label = newLabel.trim();
    if (!label) return;
    setDraft((list) => [...list, ...toDraft([label])]);
    setNewLabel("");
  }


  function handleSave() {
    // Un élément saisi mais pas encore ajouté (touche « + » oubliée) part
    // quand même : l'enregistrement d'une liste qui ignore ce qu'on vient de
    // taper serait une perte silencieuse.
    const pending = newLabel.trim();
    const current = draft.map((d) => d.label);
    const labels = normalizeChecklistLabels(pending ? [...current, pending] : current);
    const updated = onSave(labels);
    setEditing(false);
    setNewLabel("");
    Alert.alert(
      t("Checklist enregistrée"),
      updated > 0
        ? t("Appliquée à {updated} concours à venir. Les prochains concours partiront de cette liste.", { updated: updated })
        : t("Aucun concours à venir pour l'instant : les prochains partiront de cette liste.")
    );
  }

  if (!editing) {
    return (
      <View className={`${CARD} gap-2`}>
        <View className="flex-row items-center justify-between gap-3">
          <View className="flex-1 gap-0.5">
            <Text className="text-subhead font-bold uppercase tracking-wide text-link">{t("Checklist des concours")}</Text>
            <Text className="text-subhead text-muted">
              {template.length > 1
                ? t("{n} éléments · modèle appliqué à tous tes concours à venir", { n: template.length })
                : t("1 élément · modèle appliqué à tous tes concours à venir")}
            </Text>
          </View>
          <TouchableOpacity
            onPress={startEditing}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={t("Modifier la checklist des concours")}
            className="flex-row items-center gap-2 rounded-full border border-border px-4 py-2"
          >
            <MaterialCommunityIcons name="pencil-outline" size={16} color={colors.textMuted} accessibilityElementsHidden />
            <Text className="text-subhead font-semibold text-text">{t("Modifier")}</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View className={`${CARD} gap-3`}>
      <Text className="text-subhead font-bold uppercase tracking-wide text-link">{t("Checklist des concours")}</Text>
      <Text className="text-subhead text-muted">
        {t("Modifie la liste et range-la en maintenant la poignée, puis enregistre : elle s'applique à tous tes concours à venir, dans cet ordre. Ce que tu as déjà coché est conservé.")}
      </Text>

      <View className="gap-2">
        {/* Même geste que partout : maintenir la poignée puis glisser (les
            champs de texte gardent l'appui long pour la sélection). */}
        <ReorderableList
          items={draft}
          keyOf={(d) => d.key}
          onMove={(from, to) => setDraft((list) => moveChecklistItemTo(list, from, to))}
          renderItem={(d, index, drag) => (
            <View className="flex-row items-center gap-2 py-1">
              <TouchableOpacity
                onLongPress={drag.onLongPress}
                onPressOut={drag.onPressOut}
                delayLongPress={150}
                hitSlop={8}
                activeOpacity={0.6}
                accessibilityRole="button"
                accessibilityLabel={t("Déplacer {v}", { v: d.label || t("cet élément") })}
                accessibilityHint={t("Maintenir puis glisser pour ranger.")}
              >
                <MaterialCommunityIcons name="drag" size={24} color={colors.textMuted} />
              </TouchableOpacity>
              <TextInput
                className={`${INPUT} flex-1`}
                value={d.label}
                onChangeText={(text) => setDraft((list) => list.map((l) => (l.key === d.key ? { ...l, label: text } : l)))}
                accessibilityLabel={t("Élément {v}", { v: index + 1 })}
              />
              <TouchableOpacity
                onPress={() => setDraft((list) => list.filter((l) => l.key !== d.key))}
                hitSlop={8}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={t("Retirer {v}", { v: d.label || "cet élément" })}
              >
                <Text className="text-subhead text-muted">✕</Text>
              </TouchableOpacity>
            </View>
          )}
        />
        {draft.length === 0 ? <Text className="text-subhead text-muted">{t("Aucun élément pour l'instant.")}</Text> : null}
      </View>

      {draft.length < MAX_CHECKLIST_ITEMS ? (
        <View className="flex-row items-center gap-2">
          <TextInput
            className={`${INPUT} flex-1`}
            placeholder={t("Ajouter un élément…")}
            value={newLabel}
            onChangeText={setNewLabel}
            onSubmitEditing={addItem}
            returnKeyType="done"
          />
          <TouchableOpacity
            onPress={addItem}
            disabled={!newLabel.trim()}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={t("Ajouter l'élément")}
            className={`h-9 w-9 items-center justify-center rounded-full ${newLabel.trim() ? "bg-primary" : "bg-border"}`}
          >
            <Text className={`text-body font-bold ${newLabel.trim() ? "text-on-primary" : "text-muted"}`}>+</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <Text className="text-footnote text-muted">{t("Maximum {n} éléments.", { n: MAX_CHECKLIST_ITEMS })}</Text>
      )}

      <TouchableOpacity accessibilityRole="button" onPress={() => setDraft(toDraft(DEFAULT_CHECKLIST_LABELS))} activeOpacity={0.7} className="self-start">
        <Text className="text-subhead font-semibold text-link">{t("Revenir à la liste d'origine")}</Text>
      </TouchableOpacity>

      <View className="flex-row gap-2">
        <TouchableOpacity accessibilityRole="button"
          onPress={() => setEditing(false)}
          className="flex-1 items-center rounded-full border border-border p-4"
        >
          <Text className="text-body font-semibold text-muted">{t("Annuler")}</Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" onPress={handleSave} activeOpacity={0.85} className="flex-1 items-center rounded-card bg-primary p-4">
          <Text className="text-center text-body font-bold text-on-primary">{t("Enregistrer pour tous les concours à venir")}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
