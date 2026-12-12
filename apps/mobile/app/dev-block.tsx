import { useMemo, useState } from "react";
import { Alert } from "react-native";
import { Redirect, useLocalSearchParams } from "expo-router";
import { useHorses } from "@/horses/store";
import { useCoachContext } from "@/coach/useCoachContext";
import { buildProgram } from "@/coach/program";
import { blockWeekAt, snapshotBlock } from "@/coach/programBlock";
import { BlockWeekCard } from "@/coach/components/BlockWeekCard";
import { Screen } from "@/components/Screen";
import { addDays, isoDate } from "@/coach/facts";
import { BlockScreen } from "@/coach/components/ProgramBlockView";

/**
 * Aperçu d'un bloc de programme (développement seulement), sur le cheval
 * sélectionné : rien n'est enregistré ni ajouté au planning.
 * horsetrack://dev-block (3e semaine) · ?finished=1 (bilan) · ?retest=1
 * (après la reprise de la semaine 1) · ?week=1 (« Sa semaine » de l'onglet
 * Coach pendant le bloc) · ?premium=1
 */
export default function DevBlock() {
  const params = useLocalSearchParams<{ finished?: string; premium?: string; retest?: string; week?: string }>();
  const { selectedHorse } = useHorses();
  const ctx = useCoachContext(selectedHorse ?? null);
  const finished = !!params.finished;
  const retest = !!params.retest;
  const [retestResult, setRetestResult] = useState<"better" | "same" | "worse" | undefined>();
  const block = useMemo(() => {
    if (!ctx || !selectedHorse) return null;
    // Commencé il y a 2 semaines (ou 7 pour un bloc fini).
    const start = addDays(ctx.now, -(finished ? 49 : retest ? 34 : 14));
    const program = buildProgram({ ...ctx, now: start }, { kind: "focus", focus: "flat", weeks: 6, availability: { weekdays: [1, 2, 3, 4, 5, 6, 7], minutes: 60, target: 3 } });
    if (program.status !== "ok") return null;
    const b = snapshotBlock(program, { horseId: selectedHorse.id, kind: "focus", focus: "flat", blockIndex: 1, avoidExerciseIds: [] });
    return { ...b, id: `dev:${isoDate(start)}` };
  }, [ctx, selectedHorse, finished, retest]);
  if (!__DEV__) return <Redirect href="/" />;
  if (!block || !ctx || !selectedHorse) return null;
  if (params.week) {
    const now = new Date();
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
    const week = blockWeekAt(block, monday, ctx.sessions, now);
    return <Screen>{week ? <BlockWeekCard block={block} week={week} horse={selectedHorse} ctx={ctx} detailUnlocked={!!params.premium} /> : null}</Screen>;
  }
  return (
    <BlockScreen
      block={retestResult ? { ...block, retestResult } : block}
      horse={selectedHorse}
      ctx={ctx}
      availability={{ weekdays: [1, 2, 3, 4, 5, 6, 7], minutes: 60, target: 3 }}
      premium={!!params.premium}
      canPlan
      now={new Date()}
      addToPlanning={() => 0}
      replacePlanned={() => 0}
      lock={(feature) => Alert.alert("Aperçu", `Paywall : ${feature}`)}
      record={(b) => (b.retestResult ? setRetestResult(b.retestResult) : Alert.alert("Aperçu", "Rien n'est enregistré dans l'aperçu."))}
    />
  );
}
