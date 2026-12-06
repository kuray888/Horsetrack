import { Alert } from "react-native";
import { Text } from "@/components/AppText";
import { removeHorseExtras } from "@/extras/store";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams } from "expo-router";
import { HorseForm } from "@/components/HorseForm";
import { PickerOverlaySlot } from "@/components/PickerOverlay";
import { useHorses } from "@/horses/store";
import { useAgenda } from "@/agenda/store";
import { useSessions } from "@/sessions/store";
import { useWeight } from "@/horses/weightStore";
import { t } from "@/i18n";

export default function EditHorseModal() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { horses, updateHorse, removeHorse } = useHorses();
  const { removeHorseData: removeAgendaHorseData } = useAgenda();
  const { removeHorseData: removeSessionsHorseData } = useSessions();
  const { removeHorseData: removeWeightHorseData } = useWeight();
  const horse = horses.find((h) => h.id === id);
  const ownedHorseCount = horses.filter((h) => !h.sharedRole).length;

  if (!horse || horse.sharedRole) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-background">
        <Text className="text-body text-muted">
          {horse?.sharedRole ? t("Les chevaux partagés ne sont pas modifiables.") : t("Cheval introuvable.")}
        </Text>
      </SafeAreaView>
    );
  }

  function confirmDelete(leave: (after?: () => void) => void) {
    if (ownedHorseCount <= 1) {
      Alert.alert(t("Impossible"), t("Tu dois garder au moins un cheval dans ton écurie."));
      return;
    }
    Alert.alert(
      t("Supprimer ce cheval ?"),
      t("{name} et tout son historique (séances, rendez-vous, journal) seront définitivement supprimés. Cette action est irréversible.", { name: horse!.name }),
      [
        { text: t("Annuler"), style: "cancel" },
        {
          text: t("Supprimer"),
          style: "destructive",
          onPress: () => {
            // removeHorse() ne touche qu'à l'écurie locale — sans ces 3
            // appels, le journal/planning/dépenses/séances/poids du cheval
            // supprimé restaient visibles indéfiniment dans les vues non
            // filtrées par cheval (ex: Journal "tous les chevaux"), sous un
            // nom de cheval devenu "?" (cf. audit du 2026-09-14). Le serveur,
            // lui, a déjà tout supprimé via le cascade Postgres déclenché par
            // la suppression du cheval — ceci ne fait que refléter ça en local.
            // Fermée d'abord : supprimer le cheval affiché démonterait le
            // formulaire avant sa fermeture.
            const id = horse!.id;
            leave(() => {
              removeAgendaHorseData(id);
              removeSessionsHorseData(id);
              removeWeightHorseData(id);
              removeHorseExtras(id);
              removeHorse(id);
            });
          },
        },
      ]
    );
  }

  return (
    <>
    <HorseForm
      title={t("Modifier le cheval")}
      submitLabel={t("Enregistrer")}
      initial={horse}
      onSubmit={(updated) => {
        updateHorse(horse.id, updated);
      }}
      onDelete={confirmDelete}
    />
    <PickerOverlaySlot />
    </>
  );
}
