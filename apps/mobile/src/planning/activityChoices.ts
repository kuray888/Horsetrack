import { EXTRA_ACTIVITIES, LEGACY_ACTIVITIES, type ActivityType } from "@/agenda/activityKinds";

/**
 * Types de séance du formulaire (1.4.0) : 15 puces d'un coup, c'était un
 * mur. On montre les 4 types que le cavalier note le plus (120 derniers
 * jours), complétés par un ordre par défaut, plus le repos — toujours là, un
 * jour de repos remplit « Bouger ». Le type déjà choisi reste visible
 * (modification, scan, « Planifier la prochaine »). Le reste se déplie d'un
 * toucher. Logique pure, testée (activityChoices.test.ts).
 */
export const ALL_ACTIVITIES: readonly ActivityType[] = [...LEGACY_ACTIVITIES, ...EXTRA_ACTIVITIES];

/** Ordre sans historique, et départage des égalités. */
const DEFAULT_ORDER: readonly ActivityType[] = [
  "dressage",
  "plat",
  "cso",
  "balade",
  "longe",
  "travail_a_pied",
  "liberte",
  "barres_au_sol",
  "cross",
  "endurance",
  "trec",
  "concours",
  "pansage",
  "repos",
];

const TOP = 4;
const WINDOW_DAYS = 120;

export function activityChoices({
  sessions,
  selected,
  now,
}: {
  sessions: readonly { activityType: string; date: Date }[];
  /** Type déjà choisi dans le formulaire (null : « Autre »). */
  selected: string | null;
  now: Date;
}): { shown: ActivityType[]; hidden: ActivityType[] } {
  const since = now.getTime() - WINDOW_DAYS * 86_400_000;
  const counts = new Map<ActivityType, number>();
  for (const s of sessions) {
    const type = s.activityType as ActivityType;
    if (type === "repos" || !DEFAULT_ORDER.includes(type) || s.date.getTime() < since) continue;
    counts.set(type, (counts.get(type) ?? 0) + 1);
  }
  const rank = (a: ActivityType) => DEFAULT_ORDER.indexOf(a);
  const used = [...counts.keys()].sort((a, b) => counts.get(b)! - counts.get(a)! || rank(a) - rank(b));
  const top: ActivityType[] = used.slice(0, TOP);
  for (const a of DEFAULT_ORDER) {
    if (top.length >= TOP) break;
    if (a !== "repos" && !top.includes(a)) top.push(a);
  }
  const shown = [...top, "repos" as ActivityType];
  if (selected && DEFAULT_ORDER.includes(selected as ActivityType) && !shown.includes(selected as ActivityType)) {
    shown.splice(shown.length - 1, 0, selected as ActivityType);
  }
  const hidden = DEFAULT_ORDER.filter((a) => !shown.includes(a));
  return { shown, hidden };
}
