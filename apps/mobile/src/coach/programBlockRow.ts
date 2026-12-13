import type { ProgramBlock } from "@/coach/programHistory";
import { parseServerDate } from "@/lib/serverDate";
import { isSkill } from "@/coach/exerciseSkills";

/**
 * Un bloc ↔ une ligne de `program_blocks` (rls.sql « blocs-programme »). Les
 * colonnes portent ce que le serveur contrôle (type, date, durée, état) ;
 * `data` porte le reste, pour que le bloc puisse évoluer sans migration.
 * Pur, testé.
 */
export type ProgramBlockRow = {
  id: string;
  userId: string;
  horseId: string;
  kind: string;
  startedAt: string;
  weeks: number;
  status: string | null;
  data: Record<string, unknown> | null;
  updatedAt: string;
};

export function blockToRow(block: ProgramBlock, userId: string): ProgramBlockRow {
  return {
    id: block.id,
    userId,
    horseId: block.horseId,
    kind: block.kind,
    startedAt: block.startedAt,
    weeks: block.weeks,
    status: block.status ?? null,
    updatedAt: block.updatedAt ?? new Date().toISOString(),
    data: {
      ...(block.focus ? { focus: block.focus } : {}),
      exerciseIds: block.exerciseIds,
      ...(block.sessions ? { sessions: block.sessions } : {}),
      ...(block.blockIndex !== undefined ? { blockIndex: block.blockIndex } : {}),
      ...(block.avoidExerciseIds ? { avoidExerciseIds: block.avoidExerciseIds } : {}),
      ...(block.adaptedAt ? { adaptedAt: block.adaptedAt } : {}),
      ...(block.summarySeenAt ? { summarySeenAt: block.summarySeenAt } : {}),
      ...(block.createdOn ? { createdOn: block.createdOn } : {}),
      ...(block.createdDayBusy ? { createdDayBusy: true } : {}),
      ...(block.heldAfterWeek ? { heldAfterWeek: block.heldAfterWeek } : {}),
      ...(block.heldReason ? { heldReason: block.heldReason } : {}),
      ...(block.levelShift ? { levelShift: block.levelShift } : {}),
      ...(block.retestResult ? { retestResult: block.retestResult } : {}),
      ...(block.skill ? { skill: block.skill } : {}),
    },
  };
}

const KINDS = new Set(["fitness", "focus"]);
const STATUSES = new Set(["active", "finished", "paused", "abandoned"]);
const RETESTS = new Set(["better", "same", "worse"]);

/** La ligne du serveur en bloc ; null si elle est inexploitable (jamais de plantage sur une ligne étrangère). */
export function rowToBlock(row: Partial<ProgramBlockRow> & { updatedAt?: string }): ProgramBlock | null {
  if (typeof row.id !== "string" || typeof row.horseId !== "string" || typeof row.startedAt !== "string") return null;
  if (typeof row.kind !== "string" || !KINDS.has(row.kind) || typeof row.weeks !== "number") return null;
  const d = (row.data && typeof row.data === "object" ? row.data : {}) as Record<string, unknown>;
  const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  const status = typeof row.status === "string" && STATUSES.has(row.status) ? (row.status as ProgramBlock["status"]) : undefined;
  return {
    id: row.id,
    horseId: row.horseId,
    kind: row.kind as ProgramBlock["kind"],
    ...(typeof d.focus === "string" ? { focus: d.focus as ProgramBlock["focus"] } : {}),
    startedAt: row.startedAt,
    weeks: row.weeks,
    exerciseIds: strings(d.exerciseIds),
    ...(Array.isArray(d.sessions) ? { sessions: d.sessions as ProgramBlock["sessions"] } : {}),
    ...(typeof d.blockIndex === "number" ? { blockIndex: d.blockIndex } : {}),
    ...(Array.isArray(d.avoidExerciseIds) ? { avoidExerciseIds: strings(d.avoidExerciseIds) } : {}),
    ...(status ? { status } : {}),
    ...(typeof d.adaptedAt === "string" ? { adaptedAt: d.adaptedAt } : {}),
    ...(typeof d.summarySeenAt === "string" ? { summarySeenAt: d.summarySeenAt } : {}),
    ...(d.createdDayBusy === true ? { createdDayBusy: true } : {}),
    ...(typeof d.heldAfterWeek === "number" && d.heldAfterWeek > 0 ? { heldAfterWeek: d.heldAfterWeek } : {}),
    ...(d.heldReason === "missed" || d.heldReason === "hard" ? { heldReason: d.heldReason } : {}),
    ...(typeof d.createdOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.createdOn) ? { createdOn: d.createdOn } : {}),
    ...(typeof d.levelShift === "number" && [-1, 1].includes(d.levelShift) ? { levelShift: d.levelShift } : {}),
    ...(typeof d.retestResult === "string" && RETESTS.has(d.retestResult) ? { retestResult: d.retestResult as ProgramBlock["retestResult"] } : {}),
    ...(isSkill(d.skill) ? { skill: d.skill } : {}),
    ...(typeof row.updatedAt === "string" ? { updatedAt: parseServerDate(row.updatedAt).toISOString() } : {}),
  };
}
