import { useEffect, useRef } from "react";
import { useHorses } from "@/horses/store";
import { useSessions } from "@/sessions/store";
import { useAgenda } from "@/agenda/store";
import { computeMilestones, nextAfter } from "@/horses/milestones";
import { nextGoalText } from "@/horses/nextGoalText";
import { pendingCelebrations } from "@/horses/milestoneCelebration";
import { readJson, writeJson } from "@/lib/localStore";
import { useToast } from "@/components/Toast";
import { hapticSuccess } from "@/lib/haptics";
import { track } from "@/lib/analytics";
import { t } from "@/i18n";

const KEY = "celebratedMilestones";
/** Laisse le bandeau de la séance cochée annoncer d'abord son badge (cf.
 * useSessionDonePrompt, qui appelle markMilestoneCelebrated). */
const SETTLE_MS = 1500;

let celebrated: Set<string> | null = null;
let loaded: Promise<void> | null = null;

function load(): Promise<void> {
  loaded ??= readJson<string[] | null>(KEY, null).then((v) => {
    celebrated = v ? new Set(v) : null;
  });
  return loaded;
}

/** Badge déjà annoncé ailleurs (bandeau de la séance) : pas de seconde fête. */
export function markMilestoneCelebrated(horseId: string, milestoneId: string): void {
  if (!celebrated) return;
  celebrated.add(`${horseId}:${milestoneId}`);
  void writeJson(KEY, [...celebrated]);
}

/**
 * Fête un badge obtenu par un soin, un souvenir ou un repos (une séance cochée
 * l'annonce déjà dans son bandeau) : message bref et vibration de réussite.
 */
export function MilestoneWatcher() {
  const { horses } = useHorses();
  const { sessions } = useSessions();
  const { appointments, journal } = useAgenda();
  const toast = useToast();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      void load().then(() => {
        const titles = new Map<string, { title: string; horse: string; id: string; next: string | null }>();
        const unlocked: string[] = [];
        for (const h of horses) {
          const all = computeMilestones({ horseId: h.id, sessions, appointments, journal });
          for (const m of all) {
            if (!m.unlocked) continue;
            const key = `${h.id}:${m.id}`;
            unlocked.push(key);
            const next = nextAfter(all, m);
            titles.set(key, { title: m.title, horse: h.name, id: m.id, next: next ? nextGoalText(next) : null });
          }
        }
        const { toCelebrate, next } = pendingCelebrations(unlocked, celebrated);
        const changed = !celebrated || next.size !== celebrated.size;
        celebrated = next;
        if (changed) void writeJson(KEY, [...next]);
        const first = toCelebrate[0] ? titles.get(toCelebrate[0]) : undefined;
        if (!first) return;
        hapticSuccess();
        track("milestone_unlocked", { milestone: first.id, source: "watcher" });
        toast.show(
          t("Nouveau badge avec {name} : {title}", { name: first.horse, title: first.title.toLowerCase() }) + (first.next ? ` · ${first.next}` : "")
        );
      });
    }, SETTLE_MS);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [horses, sessions, appointments, journal, toast]);

  return null;
}
