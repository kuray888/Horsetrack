import { useEffect, useRef } from "react";
import { writeJson } from "@/lib/localStore";
import { persistDecision, type PersistState } from "@/lib/persistDecision";

/** Écrit `value` sous `key` à chaque changement, une fois le chargement
 * prêt (`ready`), sans réécrire l'état qu'on vient de lire (cf.
 * persistDecision). `onResult` reçoit le succès de l'écriture. */
export function usePersist<T>(key: string, value: T, ready: boolean, onResult: (ok: boolean) => void) {
  const state = useRef<PersistState<T>>({ primed: false, last: undefined });
  const result = useRef(onResult);
  useEffect(() => {
    result.current = onResult;
  }, [onResult]);
  useEffect(() => {
    if (!ready) return;
    const d = persistDecision(state.current, value);
    state.current = d.next;
    if (d.write) void writeJson(key, value).then((ok) => result.current(ok));
  }, [key, value, ready]);
}
