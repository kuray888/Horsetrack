import { COACH_LANGS } from "@/lib/coach/language";
import { z } from "zod";
import * as z4 from "zod/v4";

/**
 * Formes échangées avec l'app (entrées des routes, zod) et avec le modèle
 * (sorties structurées, zod/v4 exigé par le SDK Anthropic).
 *
 * Les faits du cheval sont transmis tels quels au modèle : le serveur n'en
 * vérifie que la taille. Les contraintes et la liste d'exercices, elles,
 * sont vérifiées précisément : c'est contre elles que la réponse du coach
 * est revérifiée (cf. validate.ts).
 */

export const SESSION_TYPES = [
  "DRESSAGE_BASICS",
  "ASSOUPLISSEMENT",
  "BARRES_AU_SOL",
  "OBSTACLE",
  "SORTIE_EXTERIEURE",
  "TRAVAIL_A_PIED",
  "RENFORCEMENT",
  "RECUPERATION",
] as const;
export type SessionType = (typeof SESSION_TYPES)[number];

export const INTENSITIES = ["LOW", "MEDIUM", "HIGH"] as const;
export type Intensity = (typeof INTENSITIES)[number];

const PHASES = ["ECHAUFFEMENT", "CORPS_DE_SEANCE", "RETOUR_AU_CALME"] as const;

/** Objet JSON borné : les faits envoyés par l'app (12 Ko au plus). */
const boundedJson = (maxBytes: number) =>
  z
    .record(z.unknown())
    .refine((v) => JSON.stringify(v).length <= maxBytes, { message: "too_large" });

export const langSchema = z.enum(COACH_LANGS);

export const suggestionSchema = z.object({
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  rest: z.boolean(),
  sessionType: z.enum(SESSION_TYPES).nullable(),
  exerciseIds: z.array(z.string().max(40)).max(8),
  durationMin: z.number().int().min(0).max(240),
  intensity: z.enum(INTENSITIES),
  reason: z.string().max(600),
  source: z.enum(["ai", "code"]),
});
export type CoachSuggestion = z.infer<typeof suggestionSchema>;

export const suggestionRequestSchema = z.object({
  horseId: z.string().min(1).max(64),
  lang: langSchema,
  facts: boundedJson(12_000),
  constraints: z.object({
    restRequired: z.boolean(),
    allowedTypes: z.array(z.enum(SESSION_TYPES)).max(SESSION_TYPES.length),
    maxIntensity: z.enum(INTENSITIES),
    minDurationMin: z.number().int().min(0).max(240),
    maxDurationMin: z.number().int().min(0).max(240),
    rules: z.array(z.string().max(300)).max(20),
  }),
  allowedExercises: z
    .array(
      z.object({
        id: z.string().max(40),
        type: z.enum(SESSION_TYPES),
        phase: z.enum(PHASES),
        title: z.string().max(200),
      })
    )
    .max(150),
  fallback: suggestionSchema,
});
export type SuggestionRequest = z.infer<typeof suggestionRequestSchema>;

const constraintsSchema = suggestionRequestSchema.shape.constraints;
const allowedExercisesSchema = suggestionRequestSchema.shape.allowedExercises;

/** Semaine préparée (1.4.0) : les jours de séance choisis par l'app, chacun
 * avec SES contraintes et sa séance de repli calculées par le code ; la
 * liste d'exercices est commune (union des types autorisés de la semaine). */
export const weekRequestSchema = z.object({
  horseId: z.string().min(1).max(64),
  lang: langSchema,
  weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  facts: boundedJson(12_000),
  days: z
    .array(z.object({ targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), constraints: constraintsSchema, fallback: suggestionSchema }))
    .min(1)
    .max(7),
  allowedExercises: allowedExercisesSchema.element.array().max(250),
});
export type WeekRequest = z.infer<typeof weekRequestSchema>;

export const questionRequestSchema = z.object({
  lang: langSchema,
  question: z.string().trim().min(2).max(300),
  records: boundedJson(24_000),
  /** Deux échanges au plus de la même conversation, du plus ancien au plus
   * récent, pour une question de suite (« et pour un poney ? »). */
  previous: z
    .array(z.object({ question: z.string().trim().max(300), answer: z.string().trim().max(700) }))
    .max(2)
    .optional(),
});
export type QuestionRequest = z.infer<typeof questionRequestSchema>;

// --- « Dis à Gin ce que tu veux travailler » (programme, Premium) ------------

/** Axes et compétences d'un programme « progresser » : mêmes valeurs que
 * l'app (apps/mobile src/coach/program.ts et exerciseSkills.ts). */
export const PROGRAM_FOCUSES = ["flat", "obstacles", "outdoor", "groundwork"] as const;
export type ProgramFocus = (typeof PROGRAM_FOCUSES)[number];
export const FOCUS_SKILLS: Record<ProgramFocus, readonly string[]> = {
  flat: ["transitions", "incurvation", "impulsion", "galop"],
  obstacles: ["abords", "equilibre", "confiance"],
  outdoor: ["confiance", "condition", "equilibre"],
  groundwork: ["respect", "confiance"],
};
export const PROGRAM_SKILLS = ["transitions", "incurvation", "impulsion", "galop", "abords", "equilibre", "confiance", "condition", "respect"] as const;

export const briefRequestSchema = z.object({
  lang: langSchema,
  goal: z.string().trim().min(3).max(300),
  /** Axes permis pour ce cheval (terrain, discipline, niveaux, santé), calculés par l'app. */
  possibleFocuses: z.array(z.enum(PROGRAM_FOCUSES)).min(1).max(4),
  horse: z.object({
    discipline: z.string().max(40).nullable(),
    level: z.string().max(40).nullable(),
    ageYears: z.number().int().min(0).max(45).nullable(),
  }),
  riderLevel: z.string().max(40).nullable(),
});
export type BriefRequest = z.infer<typeof briefRequestSchema>;

export const summaryRequestSchema = z.object({
  horseId: z.string().min(1).max(64),
  month: z.string().regex(/^\d{4}-\d{2}$/),
  lang: langSchema,
  facts: boundedJson(6_000),
});
export type SummaryRequest = z.infer<typeof summaryRequestSchema>;

// --- Sorties du modèle ---------------------------------------------------------

export const SuggestionOutput = z4.object({
  rest: z4.boolean(),
  session_type: z4.enum([...SESSION_TYPES, "NONE"]),
  exercise_ids: z4.array(z4.string()),
  duration_min: z4.number().int(),
  intensity: z4.enum(INTENSITIES),
  reason: z4.string(),
});
export type SuggestionOutput = z4.infer<typeof SuggestionOutput>;

export const WeekOutput = z4.object({
  days: z4.array(
    z4.object({
      date: z4.string(),
      rest: z4.boolean(),
      session_type: z4.enum([...SESSION_TYPES, "NONE"]),
      exercise_ids: z4.array(z4.string()),
      duration_min: z4.number().int(),
      intensity: z4.enum(INTENSITIES),
      reason: z4.string(),
    })
  ),
});
export type WeekOutput = z4.infer<typeof WeekOutput>;

/** Sources que le coach peut citer (liste fermée : jamais d'URL ni d'organisme
 * inventé). « records » : le carnet du cheval dans l'app. */
export const SOURCE_IDS = ["records", "ifce", "ffe_galops", "ffe_rules", "respe", "fei", "bhs", "aaep"] as const;
export type SourceId = (typeof SOURCE_IDS)[number];

export const QuestionOutput = z4.object({
  answer: z4.string(),
  found: z4.boolean(),
  medical_concern: z4.boolean(),
  sources: z4.array(z4.enum(SOURCE_IDS)),
});
export type QuestionOutput = z4.infer<typeof QuestionOutput>;

export const BriefOutput = z4.object({
  focus: z4.enum(PROGRAM_FOCUSES),
  skill: z4.enum([...PROGRAM_SKILLS, "NONE"]),
  summary: z4.string(),
  medical_concern: z4.boolean(),
});
export type BriefOutput = z4.infer<typeof BriefOutput>;

export const SummaryOutput = z4.object({
  summary: z4.string(),
  medical_concern: z4.boolean(),
});
export type SummaryOutput = z4.infer<typeof SummaryOutput>;
