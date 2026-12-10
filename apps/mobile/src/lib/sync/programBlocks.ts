import { supabase } from "@/lib/supabase";
import { blockToRow, rowToBlock, type ProgramBlockRow } from "@/coach/programBlockRow";
import type { ProgramBlock } from "@/coach/programHistory";
import { isMissingTable } from "@/lib/missingTable";
import { settleWrite } from "./shared";

/** Blocs de programme (cf. coach/programHistoryStore.ts, rls.sql « blocs-programme ») :
 * personnels, rattachés au compte connecté. */

export async function pushProgramBlockImpl(block: ProgramBlock, stamp?: number): Promise<void> {
  // Sans compte, rien à envoyer : le bloc repartira avec la prochaine relecture.
  const { data } = await supabase.auth.getSession();
  const userId = data.session?.user.id;
  if (!userId) return;
  const row = blockToRow(block, userId);
  const { error } = await supabase.from("program_blocks").upsert(row);
  // Table pas encore créée en base : ni file de reprise ni bandeau d'erreur, le
  // bloc reste sur le téléphone et partira dès qu'elle existe (relecture).
  if (isMissingTable(error)) return;
  await settleWrite("pushProgramBlock", "program_blocks", block.id, error, row, stamp);
}

/** Blocs du compte ; null si la lecture échoue, table absente comprise (base
 * pas encore migrée) : l'appelant garde alors ce qu'il a. */
export async function pullProgramBlocks(): Promise<ProgramBlock[] | null> {
  const { data, error } = await supabase.from("program_blocks").select("id, userId, horseId, kind, startedAt, weeks, status, data, updatedAt");
  if (error || !data) return null;
  return (data as ProgramBlockRow[]).map(rowToBlock).filter((b): b is ProgramBlock => !!b);
}
