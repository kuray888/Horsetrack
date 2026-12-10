import { useSyncExternalStore } from "react";
import { readJson, writeJson } from "@/lib/localStore";
import { addBlock, type ProgramBlock } from "@/coach/programHistory";

/** Blocs de programme planifiés, sur l'appareil (même modèle que
 * coach/availabilityStore.ts). Perdus à la réinstallation, comme les autres
 * réglages du coach : le bloc suivant repart alors des séances notées. */
const KEY = "coach_program_blocks_v1";
let state: ProgramBlock[] = [];
let ready = false;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load(): Promise<void> {
  if (!loading) {
    loading = readJson<ProgramBlock[]>(KEY, []).then((stored) => {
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

export function recordProgramBlock(block: ProgramBlock) {
  state = addBlock(state, block);
  emit();
  void load().then(() => writeJson(KEY, state));
}

/** Changement de compte : rien ne suit. */
export async function clearProgramBlocks(): Promise<void> {
  state = [];
  emit();
  await writeJson(KEY, []);
}
