import { t } from "@/i18n";
import type { WeekNeed, WeekNeedsResult } from "@/today/weekNeeds";

/**
 * Récompense juste après une saisie (1.4.0) — logique pure, testée
 * (saveReward.test.ts). Ce que la saisie vient de changer, en une ligne :
 * le besoin de la semaine qu'elle remplit, sinon où en est la semaine ; et,
 * une fois sur cinq environ, un fait réel du mois (la surprise fait revenir).
 * Jamais de pourcentage, jamais de reproche. Les confettis : semaine complète
 * seulement (rares, donc précieux).
 */
export type SaveKind = "session" | "care" | "memory" | "expense";

export type RewardFacts = { monthSessions: number; monthMinutes: number; monthMemories: number };

export type SaveRewardContent = {
  title: string;
  line: string;
  fact: string | null;
  filled: Record<WeekNeed, boolean>;
  justFilled: WeekNeed | null;
  celebrate: boolean;
};

/** Part des saisies qui montrent un fait du mois. */
export const FACT_RATE = 0.2;

const TITLES: Record<SaveKind, () => string> = {
  session: () => t("Séance notée"),
  care: () => t("Soin noté"),
  memory: () => t("Souvenir ajouté"),
  expense: () => t("Dépense notée"),
};

function hours(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return t("{m} min", { m });
  return m === 0 ? t("{h} h", { h }) : t("{h} h {m}", { h, m: String(m).padStart(2, "0") });
}

function factLine(horseName: string, f: RewardFacts): string | null {
  if (f.monthSessions > 0 && f.monthMinutes > 0) {
    return f.monthSessions === 1
      ? t("1 séance avec {name} ce mois-ci, {time} en selle", { name: horseName, time: hours(f.monthMinutes) })
      : t("{n} séances avec {name} ce mois-ci, {time} en selle", { n: f.monthSessions, name: horseName, time: hours(f.monthMinutes) });
  }
  if (f.monthSessions > 0) {
    return f.monthSessions === 1
      ? t("1 séance avec {name} ce mois-ci", { name: horseName })
      : t("{n} séances avec {name} ce mois-ci", { n: f.monthSessions, name: horseName });
  }
  if (f.monthMemories > 1) return t("{n} souvenirs avec {name} ce mois-ci", { n: f.monthMemories, name: horseName });
  return null;
}

/** La ligne du programme : une semaine complète est fêtée (et la suivante
 * annoncée), sinon le compte. Jamais un reproche. Pur, testé. */
function programLine(horseName: string, b: NonNullable<Parameters<typeof saveRewardContent>[0]["block"]>): string {
  if (b.weekComplete && b.week >= b.total) return t("Dernière semaine du programme : faite. Son bilan t'attend.");
  if (b.weekComplete) return t("Semaine {week} du programme : faite. La semaine {next} est prête pour {name}.", { week: b.week, next: b.week + 1, name: horseName });
  return t("Son programme : {done} séances faites sur {planned}, semaine {week} sur {total}", { done: b.done, planned: b.planned, week: b.week, total: b.total });
}

const NEED_DONE: Record<WeekNeed, () => string> = {
  bouger: () => t("Bouger : c'est fait pour cette semaine"),
  soigner: () => t("Soigner : c'est fait pour cette semaine"),
  moment: () => t("Un moment à deux : c'est fait pour cette semaine"),
};

export function saveRewardContent(input: {
  kind: SaveKind;
  horseName: string;
  week: WeekNeedsResult;
  facts: RewardFacts;
  /** Bloc de programme en cours sur ce cheval (coach/programBlock.ts) : une
   * séance notée dit où en est le bloc, toujours (c'est un vrai chiffre). */
  block?: { done: number; planned: number; week: number; total: number; weekComplete?: boolean } | null;
  random?: () => number;
}): SaveRewardContent {
  const { kind, horseName, week, facts } = input;
  const random = input.random ?? Math.random;
  const justFilled = week.newlyFilled[0] ?? null;
  const celebrate = week.complete && week.newlyFilled.length > 0;
  const { days, target } = week.bouger;
  const line = celebrate
    ? t("Semaine complète : {name} rayonne", { name: horseName })
    : justFilled
      ? NEED_DONE[justFilled]()
      : days <= 1
        ? t("{n} jour actif sur {target} cette semaine", { n: days, target })
        : t("{n} jours actifs sur {target} cette semaine", { n: days, target });
  return {
    title: TITLES[kind](),
    line,
    fact:
      kind === "session" && input.block
        ? programLine(horseName, input.block)
        : random() < FACT_RATE
          ? factLine(horseName, facts)
          : null,
    filled: { bouger: week.bouger.filled, soigner: week.soigner.filled, moment: week.moment.filled },
    justFilled,
    celebrate,
  };
}
