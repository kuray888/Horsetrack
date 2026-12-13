import { readJson, writeJson } from "@/lib/localStore";
import { track } from "@/lib/analytics";
import type { programSessionStats } from "@/coach/programBlock";

type Stats = ReturnType<typeof programSessionStats>;
const KEY = "program_metrics_sent_v1";

/**
 * Les mesures d'un programme, une fois chacune (audit du 2026-12-13) : la 1re
 * séance (avec son délai) et chaque semaine complète ne partent qu'une fois
 * par programme, même si on note plusieurs séances. Pur, testé.
 */
export function programEventsToSend(stats: Stats, blockId: string, kind: string, sent: ReadonlySet<string>) {
  const events: { name: "program_session_done" | "program_week_completed"; props: Record<string, string | number | boolean | null>; key: string | null }[] = [];
  const firstKey = `${blockId}:first`;
  const first = stats.first && !sent.has(firstKey);
  events.push({
    name: "program_session_done",
    props: { week: stats.week, done: stats.done, planned: stats.planned, first, days_since_start: stats.daysSinceStart, kind },
    key: first ? firstKey : null,
  });
  const weekKey = `${blockId}:w${stats.week}`;
  if (stats.weekComplete && !sent.has(weekKey)) events.push({ name: "program_week_completed", props: { week: stats.week, kind }, key: weekKey });
  return events;
}

let cache: Set<string> | null = null;

/** Envoie les mesures d'une séance notée pendant un programme, sans doublon (gardé sur l'appareil). */
export async function trackProgramSession(stats: Stats, blockId: string, kind: string) {
  if (!cache) cache = new Set(await readJson<string[]>(KEY, []));
  const events = programEventsToSend(stats, blockId, kind, cache);
  let changed = false;
  for (const e of events) {
    track(e.name, e.props);
    if (e.key) {
      cache.add(e.key);
      changed = true;
    }
  }
  // 200 clés au plus : les plus anciennes tombent.
  if (changed) void writeJson(KEY, [...cache].slice(-200));
}
