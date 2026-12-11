import { useEffect, useRef } from "react";
import { useProgramBlocks } from "@/coach/programHistoryStore";
import { useHorses } from "@/horses/store";
import { useSessions } from "@/sessions/store";
import { useAgenda } from "@/agenda/store";
import { computeMilestones, nextAfter } from "@/horses/milestones";
import { nextGoalText } from "@/horses/nextGoalText";
import { pendingCelebrations, seedIntroducedBadges } from "@/horses/milestoneCelebration";
import { celebrateBadge, getPendingReward } from "@/today/saveRewardStore";
import { readJson, writeJson } from "@/lib/localStore";
import { seasonRosette } from "@/progress/seasonRosette";
import { flotKeys, flotWonText } from "@/progress/flotCelebration";
import { hapticSuccess } from "@/lib/haptics";
import { track } from "@/lib/analytics";

const KEY = "celebratedMilestones";
/** Badges de la rosette (1.4.0) déjà notés sans fête après la mise à jour. */
const SEEDED_KEY = "celebratedMilestones_seeded_v1";
const INTRODUCED_1_4_0 = ["rosette-"];
/** Flots de saison fêtés (2026-12-08) : ceux déjà gagnés à la mise à jour
 * sont notés sans fête. */
const FLOT_SEEDED_KEY = "celebratedMilestones_flot_seeded_v1";
const INTRODUCED_FLOT = ["flot-"];
/** Laisse le bandeau de la séance cochée annoncer d'abord son badge (cf.
 * useSessionDonePrompt, qui appelle markMilestoneCelebrated). */
const SETTLE_MS = 1500;

let celebrated: Set<string> | null = null;
let seeded = true;
let flotSeeded = true;
let loaded: Promise<void> | null = null;

function load(): Promise<void> {
  loaded ??= Promise.all([
    readJson<string[] | null>(KEY, null),
    readJson<boolean>(SEEDED_KEY, false),
    readJson<boolean>(FLOT_SEEDED_KEY, false),
  ]).then(([v, s, f]) => {
    celebrated = v ? new Set(v) : null;
    seeded = s;
    flotSeeded = f;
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
 * l'annonce déjà dans son bandeau) : la carte du nouveau badge, avec le cheval
 * fier (SaveRewardHost), et vibration de réussite.
 */
export function MilestoneWatcher() {
  const { horses } = useHorses();
  const { sessions } = useSessions();
  const { appointments, journal } = useAgenda();
  const programBlocks = useProgramBlocks();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    const run = () => {
      // Une récompense après saisie est à l'écran, au même endroit : le
      // badge attend qu'elle s'efface (jamais deux cartes empilées).
      if (getPendingReward()) {
        timer.current = setTimeout(run, 800);
        return;
      }
      void load().then(() => {
        const titles = new Map<string, { title: string; horseId: string; id: string; next: string | null; flot?: { tier: number; ribbons: number } }>();
        const unlocked: string[] = [];
        // Flots de la saison d'abord : un palier gagné passe avant le badge
        // « Flot de … » de la meilleure saison qui tombe en même temps.
        for (const h of horses) {
          const r = seasonRosette({ horseId: h.id, sessions, appointments, journal, now: new Date() });
          flotKeys(h.id, r.season, r.tier).forEach((key, i) => {
            unlocked.push(key);
            const text = flotWonText(h.name, i + 1);
            titles.set(key, { title: text.title, horseId: h.id, id: key.split(":")[1], next: text.next, flot: { tier: i + 1, ribbons: r.ribbons.length } });
          });
        }
        for (const h of horses) {
          const all = computeMilestones({ horseId: h.id, sessions, appointments, journal, programBlocks });
          for (const m of all) {
            if (!m.unlocked) continue;
            const key = `${h.id}:${m.id}`;
            unlocked.push(key);
            const next = nextAfter(all, m);
            titles.set(key, { title: m.title, horseId: h.id, id: m.id, next: next ? nextGoalText(next) : null });
          }
        }
        // Badges ajoutés par la 1.4.0 (rosette) : ce qui est déjà mérité au
        // premier calcul n'est pas « nouveau » (cf. seedIntroducedBadges).
        if (!seeded) {
          celebrated = seedIntroducedBadges(unlocked, celebrated, INTRODUCED_1_4_0) ?? celebrated;
          seeded = true;
          void writeJson(SEEDED_KEY, true);
        }
        if (!flotSeeded) {
          celebrated = seedIntroducedBadges(unlocked, celebrated, INTRODUCED_FLOT) ?? celebrated;
          flotSeeded = true;
          void writeJson(FLOT_SEEDED_KEY, true);
        }
        const { toCelebrate, next } = pendingCelebrations(unlocked, celebrated);
        const changed = !celebrated || next.size !== celebrated.size;
        celebrated = next;
        if (changed) void writeJson(KEY, [...next]);
        const first = toCelebrate[0] ? titles.get(toCelebrate[0]) : undefined;
        if (!first) return;
        hapticSuccess();
        if (first.flot) track("flot_won", { tier: first.flot.tier, ribbons: first.flot.ribbons });
        else track("milestone_unlocked", { milestone: first.id, source: "watcher" });
        // Même file que la récompense après saisie (1.4.0) ; un flot a sa
        // grande carte, à partager.
        celebrateBadge({ horseId: first.horseId, title: first.title, next: first.next, flot: first.flot });
      });
    };
    timer.current = setTimeout(run, SETTLE_MS);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [horses, sessions, appointments, journal, programBlocks]);

  return null;
}
