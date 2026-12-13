import type { LevelRange } from "@/coach/exerciseLevels";
import { HEALTH_CONDITION_RULES, SESSION_META, type SessionIntensity, type SessionType } from "@/lib/sessionContent";
import {
  INTENSITY_ORDER,
  SESSION_TYPES,
  SESSION_TYPE_INFO,
  horseLevelAtLeast,
  intensityAtMost,
  libraryExercises,
  riderLevelAtLeast,
  type LibraryExercise,
} from "@/coach/exerciseLibrary";
import { MAX_HARD_SESSIONS_3D, MAX_WORK_DAYS_7, type CoachFacts } from "@/coach/facts";
import type { Discipline, HorseLevel, RiderLevel } from "@/onboarding/store";
import { zoneLabel } from "@/today/discomfort";
import { t } from "@/i18n";

/**
 * Contraintes de la prochaine séance — calculées par le code, jamais par
 * l'IA. Elles reprennent les règles déjà écrites dans l'app (conditions de
 * santé de lib/sessionContent.ts, blessures, niveaux) et y ajoutent la
 * charge de travail, les concours, les soins récents et la météo.
 *
 * Le serveur reçoit ces contraintes avec la liste des exercices autorisés,
 * et rejette toute réponse du coach qui en sort (cf.
 * apps/api/src/lib/coach/validate.ts). Logique pure, testée.
 */

export type CoachRule = { code: string; text: string };

export type CoachConstraints = {
  /** Aucune séance de travail ce jour-là : repos (ou pansage). */
  restRequired: boolean;
  allowedTypes: SessionType[];
  maxIntensity: SessionIntensity;
  minDurationMin: number;
  maxDurationMin: number;
  rules: CoachRule[];
  /** Niveau du cavalier (Galop) : écarte les exercices plus exigeants. */
  riderLevel?: RiderLevel | null;
  /** Pas de barres ni de cavalettis (« Ton terrain et ton matériel ») : écarte aussi les exercices qui en demandent. */
  noPoles?: boolean;
  /** Des barres mais pas de cavalettis : écarte les exercices qui en demandent. */
  noCavaletti?: boolean;
  /** Difficulté des exercices du corps de séance, fixée par la phase d'un
   * programme (coach/exerciseLevels.ts). Absent = tous les niveaux. */
  exerciseLevels?: LevelRange;
};

export type AllowedExercise = Pick<LibraryExercise, "id" | "type" | "phase" | "title">;

const minIntensity = (a: SessionIntensity, b: SessionIntensity) =>
  INTENSITY_ORDER.indexOf(a) <= INTENSITY_ORDER.indexOf(b) ? a : b;

/** Codes météo WMO (cf. lib/weather.ts) : neige, grésil, pluie verglaçante ; orages. */
const FREEZING_CODES = new Set([56, 57, 66, 67, 71, 73, 75, 77, 85, 86]);
const STORM_CODES = new Set([95, 96, 99]);

export function buildConstraints(facts: CoachFacts): CoachConstraints {
  const rules: CoachRule[] = [];
  let allowed = new Set<SessionType>(SESSION_TYPES);
  // Modifié par `cap` : annoncé comme union, sinon TypeScript le croit figé à "HIGH".
  let maxIntensity = "HIGH" as SessionIntensity;
  let maxDuration = 60;
  let rest = false;
  const exclude = (types: SessionType[]) => types.forEach((ty) => allowed.delete(ty));
  const only = (types: SessionType[]) => {
    allowed = new Set([...allowed].filter((ty) => types.includes(ty)));
  };
  const cap = (i: SessionIntensity) => {
    maxIntensity = minIntensity(maxIntensity, i);
  };
  const capDuration = (m: number) => {
    maxDuration = Math.min(maxDuration, m);
  };
  const { horse, load, targetDay } = facts;
  const target = targetDay.inDays;

  // Niveaux du cheval et du cavalier.
  for (const ty of SESSION_TYPES) {
    const info = SESSION_TYPE_INFO[ty];
    if (!horseLevelAtLeast(horse.level as HorseLevel, info.minHorseLevel)) allowed.delete(ty);
    if (!riderLevelAtLeast(facts.rider.level as RiderLevel | null, info.minRiderLevel)) allowed.delete(ty);
  }
  if (facts.rider.level === null || facts.rider.level === "BEGINNER") {
    rules.push({ code: "rider_beginner", text: t("Cavalier débutant : pas de saut ni de travail en côte.") });
  }

  // Terrain et matériel : jamais une séance qu'on ne peut pas faire.
  if (facts.grounds) {
    const missing: SessionType[] = [];
    if (!facts.grounds.poles) missing.push("BARRES_AU_SOL");
    if (!facts.grounds.jumps) missing.push("OBSTACLE");
    if (!facts.grounds.trails) missing.push("SORTIE_EXTERIEURE");
    if (missing.length) {
      exclude(missing);
      rules.push({ code: "grounds", text: t("Seulement ce que permettent ton terrain et ton matériel.") });
    }
    // Ni carrière, ni manège, ni pré (décision du 2026-12-13) : pas de travail
    // monté sur le plat ni de saut ; les sorties si l'extérieur est possible, le
    // travail à pied et la longe (rond de longe), la récupération.
    if (!hasFlatGround(facts.grounds)) {
      exclude(SESSION_TYPES.filter((ty) => !OFF_ARENA_TYPES.includes(ty)));
      rules.push({ code: "grounds_places", text: t("Ni carrière, ni manège, ni pré : sorties, travail à pied et récupération.") });
    }
  }

  // Discipline : seulement les types de séance qui la concernent.
  // Avec ses autres disciplines (« il fait aussi de l'obstacle ») : un type
  // est permis s'il concerne l'une d'elles.
  const practised = [horse.discipline, ...(horse.otherDisciplines ?? [])] as Discipline[];
  for (const ty of SESSION_TYPES) {
    const ds = SESSION_TYPE_INFO[ty].disciplines;
    if (ds.length > 0 && !ds.some((d) => practised.includes(d))) allowed.delete(ty);
  }

  // Conditions de santé déclarées (règles existantes de sessionContent.ts).
  for (const condition of horse.healthConditions) {
    const rule = HEALTH_CONDITION_RULES[condition];
    if (!rule) continue;
    exclude(rule.excludeTypes);
    if (rule.maxIntensity) cap(rule.maxIntensity);
    rules.push({ code: `health:${condition}`, text: rule.note.replace(/\*\*/g, "") });
  }

  // Blessure chronique : même prudence qu'une condition articulaire.
  if (horse.chronicInjuries.length > 0) {
    exclude(["OBSTACLE", "RENFORCEMENT"]);
    cap("MEDIUM");
    rules.push({ code: "injury_chronic", text: t("Blessure chronique : pas de saut ni de travail en côte, intensité modérée.") });
  }

  // Blessure en cours de récupération : rien de monté.
  if (horse.injuriesInRecovery.length > 0) {
    only(["RECUPERATION"]);
    cap("LOW");
    capDuration(25);
    rules.push({
      code: "injury_recovery",
      text: t("Blessure en cours de récupération : pas de travail monté, seulement de la marche en main, selon le protocole du vétérinaire."),
    });
  }

  // Forme du cheval.
  if (horse.fitness === "RESTING") {
    only(["RECUPERATION", "TRAVAIL_A_PIED", "SORTIE_EXTERIEURE"]);
    cap("LOW");
    capDuration(30);
    rules.push({ code: "fitness_resting", text: t("Cheval au repos : reprise très douce, 30 min au plus.") });
  } else if (horse.fitness === "REOPENING") {
    exclude(["OBSTACLE", "RENFORCEMENT"]);
    cap("MEDIUM");
    capDuration(40);
    rules.push({ code: "fitness_reopening", text: t("Remise en forme : 40 min au plus, sans saut ni côte.") });
  }

  // « Comment va … aujourd'hui ? » (today/checkIn.ts), pour son jour seulement.
  if (horse.feelsToday === "lame") {
    rest = true;
    rules.push({ code: "checkin_lame", text: t("Il boite aujourd'hui : pas de séance. Si ça dure ou s'aggrave, le vétérinaire.") });
  } else if (horse.feelsToday === "stiff" || horse.feelsToday === "tired") {
    exclude(["OBSTACLE", "RENFORCEMENT"]);
    cap("LOW");
    capDuration(30);
    rules.push({
      code: `checkin_${horse.feelsToday}`,
      text: horse.feelsToday === "stiff" ? t("Un peu raide aujourd'hui : séance légère, longue détente au pas, 30 min au plus.") : t("Fatigué aujourd'hui : séance légère, 30 min au plus."),
    });
  }

  // « Et {cheval}, après la séance ? » (today/sessionFeel.ts) : il boitait →
  // pas de séance 3 jours au plus (le vétérinaire si ça ne passe pas) ; raide
  // ou fatigué → le lendemain léger. Le « Comment va … » du jour l'emporte.
  if (horse.afterLastSession?.state === "lame") {
    rest = true;
    rules.push({ code: "after_lame", text: t("Il boitait après sa dernière séance : pas de séance. Si ça ne passe pas, appelle ton vétérinaire.") });
  } else if (horse.afterLastSession && !horse.feelsToday) {
    exclude(["OBSTACLE", "RENFORCEMENT"]);
    cap("LOW");
    capDuration(30);
    rules.push({
      code: `after_${horse.afterLastSession.state}`,
      text: horse.afterLastSession.state === "stiff" ? t("Raide après sa dernière séance : aujourd'hui léger, longue détente au pas, 30 min au plus.") : t("Fatigué après sa dernière séance : aujourd'hui léger, 30 min au plus."),
    });
  }

  // « Comment c'était ? » (today/sessionFeel.ts) : la séance d'avant a été
  // dure → celle-ci plus douce. Seulement la suivante.
  if (horse.lastFeel?.feel === "hard") {
    cap("MEDIUM");
    capDuration(40);
    rules.push({ code: "feel_hard", text: t("Tu as trouvé la dernière séance dure : celle-ci plus douce, 40 min au plus.") });
  }

  // Gêne localisée (today/discomfort.ts) : séances allégées tant qu'elle dure.
  if (horse.discomfort) {
    const leg = horse.discomfort.zone !== "back" && horse.discomfort.zone !== "neck";
    exclude(leg ? ["OBSTACLE", "BARRES_AU_SOL", "RENFORCEMENT"] : ["OBSTACLE", "RENFORCEMENT"]);
    cap("LOW");
    capDuration(30);
    rules.push({
      code: "discomfort",
      text: t("Gêne signalée ({zone}) : travail léger, 30 min au plus, sans saut, barres ni côte. Si elle dure, l'avis du vétérinaire.", { zone: zoneLabel(horse.discomfort.zone) }),
    });
  }

  // Âge du cheval (décision du 2026-12-12, seuils prudents à faire valider) :
  // un jeune cheval se construit, un âgé se ménage. Âge à l'année près.
  const age = horse.ageYears;
  if (age !== null && age >= 0) {
    if (age <= 3) {
      capDuration(20);
      cap("LOW");
      exclude(["OBSTACLE", "RENFORCEMENT"]);
      rules.push({ code: "young_3", text: t("Jeune cheval (3 ans ou moins) : 20 min au plus, tout en douceur, ni obstacle ni côte.") });
    } else if (age === 4) {
      // Les cycles jeunes chevaux commencent l'obstacle à 4 ans : permis, court et sans rien de soutenu.
      capDuration(30);
      cap("MEDIUM");
      rules.push({ code: "young_4", text: t("Jeune cheval (4 ans) : 30 min au plus, sans séance soutenue.") });
    } else if (age === 5) {
      capDuration(45);
      cap("MEDIUM");
      rules.push({ code: "young_5", text: t("Jeune cheval (5 ans) : 45 min au plus, sans séance soutenue.") });
    } else if (age >= 25) {
      capDuration(40);
      cap("MEDIUM");
      exclude(["OBSTACLE"]);
      rules.push({ code: "senior_25", text: t("Cheval âgé (25 ans et plus) : 40 min au plus, pas d'obstacle, échauffement long.") });
    } else if (age >= 20) {
      capDuration(45);
      cap("MEDIUM");
      rules.push({ code: "senior_20", text: t("Cheval âgé (20 ans et plus) : 45 min au plus, sans séance soutenue, échauffement long.") });
    }
  }

  // Poney : séances un peu plus courtes.
  if (horse.pony) {
    capDuration(50);
    rules.push({ code: "pony", text: t("Poney : 50 min au plus.") });
  }

  // Concours.
  for (const c of facts.competitions) {
    const start = c.inDays;
    const end = c.inDays + c.days - 1;
    if (target >= start && target <= end) {
      rest = true;
      rules.push({ code: "competition_day", text: t("Jour de concours : pas de séance de travail en plus.") });
    } else if (target === start - 1) {
      only(["ASSOUPLISSEMENT", "DRESSAGE_BASICS", "SORTIE_EXTERIEURE", "TRAVAIL_A_PIED"]);
      cap("LOW");
      capDuration(40);
      rules.push({ code: "competition_eve", text: t("Veille de concours : séance légère de détente, 40 min au plus.") });
    } else if (target === end + 1) {
      only(["RECUPERATION", "SORTIE_EXTERIEURE", "TRAVAIL_A_PIED"]);
      cap("LOW");
      capDuration(40);
      rules.push({ code: "competition_after", text: t("Lendemain de concours : récupération, au pas.") });
    } else if (start - target >= 2 && start - target <= 3) {
      exclude(["RENFORCEMENT"]);
      cap("MEDIUM");
      rules.push({ code: "competition_soon", text: t("Concours dans 2 à 3 jours : pas de séance éprouvante.") });
    }
  }

  // Charge de travail.
  if (load.consecutiveWorkDays >= MAX_WORK_DAYS_7 || load.sessionsDone7d >= MAX_WORK_DAYS_7) {
    rest = true;
    rules.push({ code: "load_rest", text: t("6 jours de travail cette semaine : une journée de repos s'impose.") });
  } else if (load.hardSessions3d >= MAX_HARD_SESSIONS_3D) {
    exclude(["OBSTACLE", "RENFORCEMENT"]);
    cap("MEDIUM");
    rules.push({ code: "load_hard", text: t("Deux séances intenses ces 3 derniers jours : séance plus légère.") });
  }

  // Soins récents.
  const recent = (type: string, days: number) => facts.health.recent.some((h) => h.type === type && h.daysAgo <= days);
  const onTarget = (type: string) => facts.health.upcoming.some((h) => h.type === type && h.inDays === target);
  if (recent("vaccination", 2) || onTarget("vaccination")) {
    cap("LOW");
    capDuration(30);
    rules.push({ code: "vaccine", text: t("Vaccin récent : 48 h de travail léger.") });
  }
  if (recent("osteo", 1) || onTarget("osteo")) {
    cap("LOW");
    capDuration(30);
    rules.push({ code: "osteo", text: t("Ostéopathe : journée légère le jour même et le lendemain.") });
  }

  // Météo du jour visé.
  const weather = facts.weather.find((w) => w.inDays === target);
  if (weather) {
    if (weather.minC <= -1 || FREEZING_CODES.has(weather.code)) {
      // Avec un manège, le sol couvert ne gèle pas : seulement pas de sortie.
      const indoor = facts.grounds?.places?.includes("indoor") === true;
      exclude(SESSION_TYPES.filter((ty) => SESSION_TYPE_INFO[ty].outdoor || (!indoor && SESSION_TYPE_INFO[ty].impact)));
      rules.push(
        indoor
          ? { code: "weather_frost", text: t("Gel ou neige annoncés : au manège, pas de sortie.") }
          : { code: "weather_frost", text: t("Gel ou neige annoncés : pas de saut, de barres ni de sortie sur sol dur.") }
      );
    }
    if (STORM_CODES.has(weather.code)) {
      exclude(SESSION_TYPES.filter((ty) => SESSION_TYPE_INFO[ty].outdoor));
      rules.push({ code: "weather_storm", text: t("Orage annoncé : pas de sortie en extérieur.") });
    }
    if (weather.maxC >= 32) {
      cap("MEDIUM");
      capDuration(40);
      rules.push({ code: "weather_heat", text: t("Forte chaleur : 40 min au plus, aux heures fraîches.") });
    }
  }

  // Plafond « léger » : le saut et la côte ne se font pas légèrement. Les
  // autres types se pratiquent à l'intensité plafonnée.
  if (maxIntensity === "LOW") {
    for (const ty of [...allowed]) if (!intensityAtMost(SESSION_TYPE_INFO[ty].intensity, "MEDIUM")) allowed.delete(ty);
  }

  if (allowed.size === 0) {
    rest = true;
    rules.push({ code: "nothing_allowed", text: t("Aucune séance adaptée ce jour-là : repos ou pansage.") });
  }

  return {
    restRequired: rest,
    allowedTypes: rest ? [] : SESSION_TYPES.filter((ty) => allowed.has(ty)),
    maxIntensity,
    minDurationMin: Math.min(20, maxDuration),
    maxDurationMin: maxDuration,
    rules,
    riderLevel: (facts.rider.level as RiderLevel | null) ?? null,
    noPoles: facts.grounds?.poles === false,
    noCavaletti: facts.grounds?.cavaletti === false,
  };
}

/** Exercices que le coach a le droit de choisir : ceux des types autorisés. */
export function allowedExercises(constraints: CoachConstraints): AllowedExercise[] {
  if (constraints.restRequired) return [];
  return libraryExercises()
    .filter(
      (e) => constraints.allowedTypes.includes(e.type) && riderLevelAtLeast(constraints.riderLevel ?? null, e.minRiderLevel) && !(constraints.noPoles && e.needsPoles) && !((constraints.noPoles || constraints.noCavaletti) && e.needsCavaletti)
    )
    .map((e) => ({ id: e.id, type: e.type, phase: e.phase, title: e.title.replace(/\*\*/g, "") }));
}

/** Durée de base d'un type, ramenée dans les bornes. */
export function clampDuration(type: SessionType, c: CoachConstraints): number {
  return Math.max(c.minDurationMin, Math.min(c.maxDurationMin, SESSION_META[type].baseDurationMin));
}

/** Ce qui manque pour composer une séance (composeExercises) : `true` = ni
 * barres ni cavalettis, « cavaletti » = des barres sans cavalettis. */
export function missingKit(c: Pick<CoachConstraints, "noPoles" | "noCavaletti">): boolean | "cavaletti" {
  return c.noPoles ? true : c.noCavaletti ? "cavaletti" : false;
}

/** Les séances possibles sans carrière, manège ni pré. */
const OFF_ARENA_TYPES: readonly SessionType[] = ["SORTIE_EXTERIEURE", "TRAVAIL_A_PIED", "RECUPERATION"];

/** Un terrain pour travailler monté sur le plat : carrière, manège ou pré.
 * Lieux inconnus = oui (comptes d'avant : rien ne change). */
function hasFlatGround(g: CoachFacts["grounds"]): boolean {
  const places = g?.places;
  return !places || places.some((p) => p === "arena" || p === "indoor" || p === "field");
}
