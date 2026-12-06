import { createContext, useContext } from "react";

/**
 * Coupe le défilement de l'écran pendant un geste qui déplace un élément
 * (cf. components/ReorderableList.tsx) : sans ça, la page défile sous le
 * doigt au lieu de laisser glisser la tâche. Fourni par `Screen` ; hors d'un
 * `Screen`, sans effet.
 */
export const ScrollLockContext = createContext<(locked: boolean) => void>(() => {});

export function useScrollLock(): (locked: boolean) => void {
  return useContext(ScrollLockContext);
}
