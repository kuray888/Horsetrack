/** État de navigation réduit à ce qu'il faut pour trouver un navigateur. */
export type NavState = {
  key?: string;
  routeNames?: string[];
  routes?: { name?: string; state?: NavState }[];
};

/** Premier navigateur (en largeur) qui déclare l'écran `routeName`. */
export function findNavigatorWith(state: NavState | undefined, routeName: string): NavState | null {
  const queue: NavState[] = state ? [state] : [];
  while (queue.length > 0) {
    const s = queue.shift()!;
    if (s.routeNames?.includes(routeName)) return s;
    for (const r of s.routes ?? []) if (r.state) queue.push(r.state);
  }
  return null;
}

/** RESET de la pile `targetKey` vers les seuls onglets (l'Accueil est leur premier écran). */
export function rootResetAction(targetKey: string) {
  return { type: "RESET", payload: { index: 0, routes: [{ name: "(tabs)" }] }, target: targetKey };
}

/** Vrai si la pile ne contient plus que l'écran `routeName`. */
export function onlyRouteIs(state: NavState | null, routeName: string): boolean {
  return !!state?.routes && state.routes.length === 1 && state.routes[0].name === routeName;
}
