import { useMemo } from "react";
import { Alert } from "react-native";
import { Redirect, useLocalSearchParams } from "expo-router";
import { useHorses } from "@/horses/store";
import { useCoachContext } from "@/coach/useCoachContext";
import { buildProgram } from "@/coach/program";
import { snapshotBlock } from "@/coach/programBlock";
import { addDays, isoDate } from "@/coach/facts";
import { BlockScreen } from "@/coach/components/ProgramBlockView";

/**
 * Aperçu d'un bloc de programme (développement seulement), sur le cheval
 * sélectionné : rien n'est enregistré ni ajouté au planning.
 * horsetrack://dev-block (3e semaine) · ?finished=1 (bilan) · ?premium=1
 */
export default function DevBlock() {
  const params = useLocalSearchParams<{ finished?: string; premium?: string }>();
  const { selectedHorse } = useHorses();
  const ctx = useCoachContext(selectedHorse ?? null);
  const finished = !!params.finished;
  const block = useMemo(() => {
    if (!ctx || !selectedHorse) return null;
    // Commencé il y a 2 semaines (ou 7 pour un bloc fini).
    const start = addDays(ctx.now, -(finished ? 49 : 14));
    const program = buildProgram({ ...ctx, now: start }, { kind: "focus", focus: "flat", weeks: 6, availability: { weekdays: [1, 2, 3, 4, 5, 6, 7], minutes: 60, target: 3 } });
    if (program.status !== "ok") return null;
    const b = snapshotBlock(program, { horseId: selectedHorse.id, kind: "focus", focus: "flat", blockIndex: 1, avoidExerciseIds: [] });
    return { ...b, id: `dev:${isoDate(start)}` };
  }, [ctx, selectedHorse, finished]);
  if (!__DEV__) return <Redirect href="/" />;
  if (!block || !ctx || !selectedHorse) return null;
  return (
    <BlockScreen
      block={block}
      horse={selectedHorse}
      ctx={ctx}
      availability={{ weekdays: [1, 2, 3, 4, 5, 6, 7], minutes: 60, target: 3 }}
      premium={!!params.premium}
      canPlan
      now={new Date()}
      addToPlanning={() => 0}
      replacePlanned={() => 0}
      lock={(feature) => Alert.alert("Aperçu", `Paywall : ${feature}`)}
      record={() => Alert.alert("Aperçu", "Rien n'est enregistré dans l'aperçu.")}
    />
  );
}
