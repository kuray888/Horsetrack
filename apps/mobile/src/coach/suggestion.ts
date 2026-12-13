import { exerciseLevel, type LevelRange } from "@/coach/exerciseLevels";
import { exerciseHasSkill, type Skill } from "@/coach/exerciseSkills";
import type { Lang } from "@/i18n";
import { SESSION_META, type SessionIntensity, type SessionType } from "@/lib/sessionContent";
import { SESSION_TYPE_INFO, exerciseById, intensityAtMost, riderLevelAtLeast } from "@/coach/exerciseLibrary";
import { allowedExercises, clampDuration, missingKit, type AllowedExercise, type CoachConstraints } from "@/coach/constraints";
import type { CoachFacts } from "@/coach/facts";
import type { ActivityType } from "@/agenda/activityKinds";
import type { Discipline, RiderLevel } from "@/onboarding/store";
import { t } from "@/i18n";

/**
 * « Ta prochaine séance » : la suggestion calculée par le code. C'est elle
 * que voit un compte gratuit, et celle que le serveur renvoie quand la
 * réponse du coach ne respecte pas les contraintes. Logique pure, testée.
 */

export type CoachSuggestion = {
  targetDate: string;
  rest: boolean;
  sessionType: SessionType | null;
  exerciseIds: string[];
  durationMin: number;
  intensity: SessionIntensity;
  /** Une ou deux phrases. */
  reason: string;
  /** "ai" : choisie et expliquée par le coach ; "code" : calculée ici. */
  source: "ai" | "code";
  /** Programme : reprend les exercices de la semaine 1, pour voir le progrès (coach/program.ts). */
  retest?: boolean;
};

/** Séances du planning → type de la bibliothèque le plus proche. */
const TYPES_OF_ACTIVITY: Partial<Record<ActivityType, SessionType[]>> = {
  dressage: ["DRESSAGE_BASICS", "ASSOUPLISSEMENT"],
  plat: ["DRESSAGE_BASICS", "ASSOUPLISSEMENT"],
  barres_au_sol: ["BARRES_AU_SOL"],
  cso: ["BARRES_AU_SOL", "OBSTACLE"],
  cross: ["OBSTACLE"],
  balade: ["SORTIE_EXTERIEURE"],
  endurance: ["RENFORCEMENT", "SORTIE_EXTERIEURE"],
  trec: ["SORTIE_EXTERIEURE"],
  longe: ["TRAVAIL_A_PIED"],
  travail_a_pied: ["TRAVAIL_A_PIED"],
  liberte: ["TRAVAIL_A_PIED"],
};

/** Jours depuis la dernière séance faite de ce type (99 si jamais). */
function daysSince(type: SessionType, facts: CoachFacts): number {
  const hit = facts.last28Days.find((s) => s.done && (TYPES_OF_ACTIVITY[s.activity] ?? []).includes(type));
  return hit ? hit.daysAgo : 99;
}

/** Types de séance propres à chaque discipline, du plus central au moins
 * central. La variété se joue entre les trois premiers autorisés : un
 * cheval de dressage ne reçoit pas du travail en côte parce qu'il n'en a
 * « jamais fait ». */
const DISCIPLINE_PREFERENCE: Record<Discipline, SessionType[]> = {
  DRESSAGE: ["DRESSAGE_BASICS", "ASSOUPLISSEMENT", "SORTIE_EXTERIEURE", "BARRES_AU_SOL", "TRAVAIL_A_PIED", "RENFORCEMENT"],
  SHOW_JUMPING: ["BARRES_AU_SOL", "OBSTACLE", "DRESSAGE_BASICS", "ASSOUPLISSEMENT", "SORTIE_EXTERIEURE", "RENFORCEMENT"],
  HUNTER: ["BARRES_AU_SOL", "OBSTACLE", "DRESSAGE_BASICS", "ASSOUPLISSEMENT", "SORTIE_EXTERIEURE"],
  EVENTING: ["DRESSAGE_BASICS", "BARRES_AU_SOL", "OBSTACLE", "RENFORCEMENT", "SORTIE_EXTERIEURE", "ASSOUPLISSEMENT"],
  ENDURANCE: ["SORTIE_EXTERIEURE", "RENFORCEMENT", "ASSOUPLISSEMENT", "DRESSAGE_BASICS", "TRAVAIL_A_PIED"],
  LEISURE: ["SORTIE_EXTERIEURE", "ASSOUPLISSEMENT", "DRESSAGE_BASICS", "TRAVAIL_A_PIED", "BARRES_AU_SOL"],
  ETHOLOGY: ["TRAVAIL_A_PIED", "SORTIE_EXTERIEURE", "ASSOUPLISSEMENT", "DRESSAGE_BASICS"],
  WESTERN: ["DRESSAGE_BASICS", "ASSOUPLISSEMENT", "SORTIE_EXTERIEURE", "TRAVAIL_A_PIED", "RENFORCEMENT"],
  ATTELAGE: ["DRESSAGE_BASICS", "ASSOUPLISSEMENT", "TRAVAIL_A_PIED", "SORTIE_EXTERIEURE", "RENFORCEMENT"],
};

function restReason(constraints: CoachConstraints): string {
  return constraints.rules.find((r) => ["competition_day", "load_rest", "nothing_allowed"].includes(r.code))?.text ?? t("Journée de repos.");
}

/** `weekTypes` : types déjà placés plus tôt dans la même semaine (planning de
 * la semaine, coach/weekPlan.ts). Plusieurs types partagent une activité
 * (dressage et assouplissements, barres et saut) : sans eux, l'historique ne
 * les distingue pas et la semaine n'alternait que deux types, avec les mêmes
 * exercices. */
/** Rotation d'un programme de plusieurs semaines (coach/program.ts) : le rang
 * du bloc décale le cycle, pour que deux blocs ne se ressemblent pas. */
export type VariantRotation = {
  /** Décalage de la rotation : le rang du bloc. */
  offset?: number;
  /** Corps de séance déjà donnés dans ce bloc (bodyKey). */
  avoid?: ReadonlySet<string>;
  /** « Tu veux travailler quoi ? » d'un programme (coach/exerciseSkills.ts). */
  skill?: Skill;
};

/**
 * Les exercices d'une séance (« TYPE.variante.rang »). Chaque variante de la
 * bibliothèque a la même forme (échauffement, deux exercices, retour au
 * calme) : on prend chaque partie dans une variante différente. Avec 4
 * variantes, 16 corps de séance par type au lieu de 4, tous déjà écrits.
 * Avant, une séance reprenait une variante entière et revenait toutes les 4
 * semaines ; trois blocs de suite ne comptaient que 12 séances différentes.
 *
 * `cycle` avance d'une unité par semaine (et du rang du bloc) : à une séance
 * par semaine, les 16 combinaisons passent avant qu'une revienne, et aucun
 * exercice du corps ne revient la semaine suivante. `used` (séances du même
 * type plus tôt dans la semaine) décale tout de 2. Une partie dont la phase ne
 * correspond pas (variante de forme différente) reste celle du premier
 * exercice. Pur, testé.
 */
export function composeExercises(
  type: SessionType,
  cycle: number,
  used = 0,
  riderLevel: RiderLevel | null = null,
  noPoles: boolean | "cavaletti" = false,
  levelsIn: LevelRange | null = null,
  avoid: ReadonlySet<string> | null = null,
  skill: Skill | null = null
): string[] {
  // Le niveau 3 seulement à partir du Galop 5 (« si le Galop du cavalier le
  // permet ») ; niveau inconnu = débutant, par prudence.
  const levels: LevelRange | null =
    levelsIn && !riderLevelAtLeast(riderLevel, "GALOP_5_7") && levelsIn.max > 2 ? { min: Math.min(levelsIn.min, 2) as 1 | 2, max: 2 } : levelsIn;
  const variants = SESSION_META[type].exerciseVariants;
  const n = variants.length;
  if (n === 0) return [];
  // Un exercice trop exigeant pour le niveau du cavalier (Galop), ou qui
  // demande des barres qu'il n'a pas, est remplacé par le même rang de la
  // variante suivante qui lui convient.
  const fits = (v: number, j: number) => {
    const step = variants[v]?.[j];
    // `true` : ni barres ni cavalettis ; « cavaletti » : des barres, pas de cavalettis.
    if (noPoles === true && step?.needsPoles) return false;
    if (noPoles && step?.needsCavaletti) return false;
    return !step?.minRiderLevel || riderLevelAtLeast(riderLevel, step.minRiderLevel);
  };
  // Difficulté de la phase (coach/exerciseLevels.ts) : seulement pour le
  // corps de séance, et seulement s'il reste un exercice dans la plage ;
  // sinon la règle du niveau du cavalier et du matériel suffit.
  // Le premier exercice du corps porte la progression (dans la plage) ; le
  // second garde la variété, jusqu'au niveau 2 (ou au plafond s'il est plus haut).
  const firstBody = variants[0]?.findIndex((st) => st.phase === "CORPS_DE_SEANCE") ?? -1;
  const inRange = (v: number, j: number) => {
    if (!levels || variants[v]?.[j]?.phase !== "CORPS_DE_SEANCE") return true;
    const level = exerciseLevel(`${type}.${v}.${j}`);
    return j === firstBody ? level >= levels.min && level <= levels.max : level <= Math.max(2, levels.max);
  };
  // « Tu veux travailler quoi ? » (coach/exerciseSkills.ts) : d'abord les
  // exercices du corps qui travaillent cette compétence.
  const skilled = (v: number, j: number) =>
    !skill || variants[v]?.[j]?.phase !== "CORPS_DE_SEANCE" || exerciseHasSkill(`${type}.${v}.${j}`, skill);
  // Plage qui monte (« 2 à 3 », seconde moitié du travail ciblé) : le premier
  // exercice du corps prend d'abord le haut de la plage (décision du
  // 2026-12-14 : le niveau 3 n'était jamais atteint), sinon le reste.
  const top = (v: number, j: number) => !levels || levels.min === levels.max || j !== firstBody || exerciseLevel(`${type}.${v}.${j}`) === levels.max;
  const tiers = [
    (v: number, j: number) => fits(v, j) && inRange(v, j) && top(v, j) && skilled(v, j),
    (v: number, j: number) => fits(v, j) && inRange(v, j) && top(v, j),
    (v: number, j: number) => fits(v, j) && inRange(v, j) && skilled(v, j),
    (v: number, j: number) => fits(v, j) && inRange(v, j),
    (v: number, j: number) => fits(v, j),
  ];
  const usable = (v: number, j: number) => {
    const samePhase = (cand: number) => variants[cand]?.[j]?.phase === variants[v]?.[j]?.phase;
    for (const ok of tiers) {
      if (ok(v, j)) return v;
      // On tourne parmi ceux qui conviennent (rang v), pour que deux
      // semaines voisines ne retombent pas sur le même exercice.
      const list = Array.from({ length: n }, (_, k) => k).filter((cand) => samePhase(cand) && ok(cand, j));
      if (list.length) return list[v % list.length];
    }
    return v;
  };
  const c = Math.max(0, cycle);
  const first = (c + 2 * used) % n;
  const second = (c + 1 + Math.floor(c / n) + 2 * used) % n;
  const warmUp = (c + 2 + 3 * used) % n;
  const coolDown = (c + 3 + used) % n;
  const template = variants[first];
  let bodySeen = 0;
  const chosen = template.map((step, j) => {
    const source =
      step.phase === "ECHAUFFEMENT" ? warmUp : step.phase === "RETOUR_AU_CALME" ? coolDown : bodySeen++ === 0 ? first : second;
    const v = variants[source]?.[j]?.phase === step.phase ? source : first;
    return usable(v, j);
  });
  const ids = (vs: readonly number[]) => vs.map((v, j) => `${type}.${v}.${j}`);
  const seen = (key: string) => !!avoid?.has(key);
  if (!seen(bodyKey(ids(chosen)))) return ids(chosen);
  // Corps déjà donné dans ce bloc (les niveaux resserrent le choix) : on change
  // d'abord le second exercice, puis le premier, sans sortir des règles.
  const body = template.map((st, j) => (st.phase === "CORPS_DE_SEANCE" ? j : -1)).filter((j) => j >= 0);
  const options = (j: number) => {
    const others = Array.from({ length: n - 1 }, (_, k) => (chosen[j] + k + 1) % n).filter(
      (cand) => variants[cand]?.[j]?.phase === template[j].phase && fits(cand, j) && inRange(cand, j)
    );
    // La compétence choisie d'abord, puis le reste de la plage.
    return [chosen[j], ...others.filter((c) => skilled(c, j)), ...others.filter((c) => !skilled(c, j))];
  };
  if (body.length === 2) {
    for (const a of options(body[0]))
      for (const b of options(body[1])) {
        const next = [...chosen];
        next[body[0]] = a;
        next[body[1]] = b;
        if (!seen(bodyKey(ids(next)))) return ids(next);
      }
  }
  return ids(chosen);
}

/** Les corps de séance d'une liste d'exercices de plusieurs séances à la
 * suite (exerciseIds d'un bloc) : chaque séance commence à son échauffement. */
export function bodyKeys(exerciseIds: readonly string[]): string[] {
  const sessions: string[][] = [];
  for (const id of exerciseIds) {
    const [type, v, j] = id.split(".");
    const phase = SESSION_META[type as SessionType]?.exerciseVariants[Number(v)]?.[Number(j)]?.phase;
    if (phase === "ECHAUFFEMENT" || sessions.length === 0) sessions.push([]);
    sessions[sessions.length - 1].push(id);
  }
  return sessions.map(bodyKey).filter(Boolean);
}

/** Le corps de séance d'une liste d'exercices (sans échauffement ni retour au
 * calme) : ce qui ne doit pas revenir dans un même bloc. */
export function bodyKey(exerciseIds: readonly string[]): string {
  return exerciseIds
    .filter((id) => {
      const [type, v, j] = id.split(".");
      return SESSION_META[type as SessionType]?.exerciseVariants[Number(v)]?.[Number(j)]?.phase === "CORPS_DE_SEANCE";
    })
    .join(",");
}

/** Décalage de la rotation d'un bloc au suivant : premier avec le nombre de
 * variantes (5), sinon le premier exercice retombe au même endroit à chaque bloc. */
const BLOCK_ROTATION_STEP = 6;

/** « Facile » à la séance d'avant (today/sessionFeel.ts) : minutes en plus. */
export const FEEL_EASY_BONUS_MIN = 5;

/** Numéro de la semaine (du lundi) d'un jour « AAAA-MM-JJ », compté depuis 1970. */
function weekNumber(isoDay: string): number {
  const [y, m, d] = isoDay.split("-").map(Number);
  const days = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  // Le 1er janvier 1970 était un jeudi : +3 cale les semaines sur le lundi.
  return Math.max(0, Math.floor((days + 3) / 7));
}

export function codeSuggestion(
  facts: CoachFacts,
  constraints: CoachConstraints,
  weekTypes: readonly SessionType[] = [],
  rotation: VariantRotation = {}
): CoachSuggestion {
  const base = { targetDate: facts.targetDay.date, source: "code" as const };
  if (constraints.restRequired || constraints.allowedTypes.length === 0) {
    return { ...base, rest: true, sessionType: null, exerciseIds: [], durationMin: 0, intensity: "LOW", reason: restReason(constraints) };
  }
  // Parmi les trois types les plus propres à la discipline encore autorisés,
  // le moins travaillé récemment. Récupération seulement s'il ne reste rien.
  const preference = DISCIPLINE_PREFERENCE[facts.horse.discipline as Discipline] ?? DISCIPLINE_PREFERENCE.LEISURE;
  const usable = (list: readonly SessionType[]) => list.filter((ty) => constraints.allowedTypes.includes(ty) && ty !== "RECUPERATION");
  // Autres disciplines : leurs deux types les plus propres entrent dans la
  // variété, à côté des trois de la discipline principale.
  const others = (facts.horse.otherDisciplines ?? []).flatMap((d) => usable(DISCIPLINE_PREFERENCE[d as Discipline] ?? []).slice(0, 2));
  const main = usable([...preference, ...constraints.allowedTypes]).filter((ty, i, all) => all.indexOf(ty) === i).slice(0, 3);
  const ranked = [...main, ...others].filter((ty, i, all) => all.indexOf(ty) === i);
  const candidates = ranked.length ? ranked : constraints.allowedTypes;
  const usedThisWeek = (ty: SessionType) => weekTypes.filter((w) => w === ty).length;
  const type = [...candidates].sort(
    (a, b) =>
      usedThisWeek(a) - usedThisWeek(b) ||
      daysSince(b, facts) - daysSince(a, facts) ||
      candidates.indexOf(a) - candidates.indexOf(b)
  )[0];

  const exerciseIds = composeExercises(type, weekNumber(facts.targetDay.date) + (rotation.offset ?? 0) * BLOCK_ROTATION_STEP, usedThisWeek(type), (facts.rider.level as RiderLevel | null) ?? null, missingKit(constraints), constraints.exerciseLevels ?? null, rotation.avoid ?? null, rotation.skill ?? null);

  const typeIntensity = SESSION_TYPE_INFO[type].intensity;
  const intensity = intensityAtMost(typeIntensity, constraints.maxIntensity) ? typeIntensity : constraints.maxIntensity;
  const since = daysSince(type, facts);
  const reason =
    since >= 99
      ? t("{title} : pas travaillé ces quatre dernières semaines.", { title: SESSION_META[type].title })
      : t("{title} : le moins travaillé ces derniers jours (il y a {days} j).", { title: SESSION_META[type].title, days: since });
  // La règle du terrain s'applique à toutes les séances : pas besoin de la
  // répéter dans chaque raison.
  const ruleNote = constraints.rules.find((r) => r.code !== "grounds")?.text;
  // « Comment c'était ? » : facile → un peu plus long, jamais au-delà de la limite du jour.
  const easy = facts.horse.lastFeel?.feel === "easy" && clampDuration(type, constraints) < constraints.maxDurationMin;

  return {
    ...base,
    rest: false,
    sessionType: type,
    exerciseIds,
    durationMin: easy ? Math.min(constraints.maxDurationMin, clampDuration(type, constraints) + FEEL_EASY_BONUS_MIN) : clampDuration(type, constraints),
    intensity,
    reason: [reason, ruleNote, easy ? t("La dernière séance t'a paru facile : 5 min de plus.") : null].filter(Boolean).join(" "),
  };
}

/** Ce que le serveur reçoit pour vérifier la réponse du coach. */
export function suggestionRequestBody(facts: CoachFacts, constraints: CoachConstraints, lang: Lang) {
  const allowed: AllowedExercise[] = allowedExercises(constraints);
  return {
    lang,
    facts,
    constraints: {
      restRequired: constraints.restRequired,
      allowedTypes: constraints.allowedTypes,
      maxIntensity: constraints.maxIntensity,
      minDurationMin: constraints.minDurationMin,
      maxDurationMin: constraints.maxDurationMin,
      rules: constraints.rules.map((r) => r.text),
    },
    allowedExercises: allowed,
    fallback: codeSuggestion(facts, constraints),
  };
}

/** « Planifier » : la séance prévue créée à partir de la suggestion. */
export function plannedSessionFromSuggestion(s: CoachSuggestion): {
  date: Date;
  activityType: ActivityType;
  durationMinutes: number;
  intensity: "low" | "medium" | "high";
  notes: string;
} | null {
  if (s.rest || !s.sessionType) return null;
  const [y, m, d] = s.targetDate.split("-").map(Number);
  const lines = s.exerciseIds
    .map((id) => exerciseById(id))
    .filter((e): e is NonNullable<typeof e> => !!e)
    .map((e) => `• ${e.title.replace(/\*\*/g, "")}`);
  return {
    date: new Date(y, m - 1, d),
    activityType: SESSION_TYPE_INFO[s.sessionType].activity,
    durationMinutes: s.durationMin,
    intensity: s.intensity.toLowerCase() as "low" | "medium" | "high",
    notes: [t("Proposée par le coach : {reason}", { reason: s.reason }), ...lines].join("\n"),
  };
}
