import { useSyncExternalStore } from "react";
import { readJsonChecked, writeJson } from "@/lib/localStore";
import { addBlock, mergeBlocksFromServer, type ProgramBlock } from "@/coach/programHistory";
import { pullProgramBlocks, pushProgramBlock } from "@/lib/cloudSync";
import { noteRemoteSnapshot, syncGuard } from "@/lib/remoteIndex";
import { pendingIdsFor } from "@/lib/syncQueue";

/** Blocs de programme planifiés, sur l'appareil (même modèle que
 * coach/availabilityStore.ts). Perdus à la réinstallation, comme les autres
 * réglages du coach : le bloc suivant repart alors des séances notées. */
const KEY = "coach_program_blocks_v1";
let state: ProgramBlock[] = [];
let ready = false;
/** Lecture du fichier local ratée : on n'écrit rien (on effacerait les blocs). */
let readFailed = false;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load(): Promise<void> {
  if (!loading) {
    loading = readJsonChecked<ProgramBlock[]>(KEY, []).then(({ ok, value: stored }) => {
      if (!ok) readFailed = true;
      const valid = Array.isArray(stored) ? stored.filter((b) => b && typeof b.id === "string" && typeof b.horseId === "string" && typeof b.startedAt === "string") : [];
      state = valid.reduce((all, b) => addBlock(all, b), state);
      ready = true;
      emit();
    });
  }
  return loading;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  void load();
  return () => listeners.delete(listener);
}

const get = () => state;

export function useProgramBlocks(): ProgramBlock[] {
  return useSyncExternalStore(subscribe, get, get);
}

/** L'historique est lu : avant, le rang d'un bloc serait faux (0). */
export function useProgramBlocksReady(): boolean {
  return useSyncExternalStore(subscribe, () => ready, () => ready);
}

/** Enregistre (ou remplace) un bloc : sur le téléphone d'abord, puis envoyé au
 * serveur (reprise par la file de synchro). `updatedAt` départage deux appareils. */
export function recordProgramBlock(block: ProgramBlock) {
  const stamped = { ...block, updatedAt: new Date().toISOString() };
  state = addBlock(state, stamped);
  emit();
  void load().then(() => {
    if (!readFailed) writeJson(KEY, state);
  });
  pushProgramBlock(stamped).catch(() => {});
}

/** Relecture du compte (cf. lib/cloudRefresh.tsx) : la version la plus récente
 * de chaque bloc gagne ; ce que le serveur n'a pas encore lui est renvoyé. */
export async function refreshProgramBlocks(pullStartedAt: number): Promise<void> {
  await load();
  const remote = await pullProgramBlocks().catch(() => null);
  if (!remote) return;
  const guard = syncGuard("program_blocks", pullStartedAt, pendingIdsFor("program_blocks"));
  const { items, toPush, changed } = mergeBlocksFromServer(state, remote, guard.isProtected);
  for (const b of toPush) pushProgramBlock(b).catch(() => {});
  if (changed) {
    state = items;
    emit();
    await writeJson(KEY, state);
  }
  noteRemoteSnapshot("program_blocks", remote.map((b) => b.id), pullStartedAt);
}

/** Changement de compte : rien ne suit. */
export async function clearProgramBlocks(): Promise<void> {
  state = [];
  emit();
  await writeJson(KEY, []);
}
