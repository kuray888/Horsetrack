/** État de navigation réduit à ce qu'il faut pour trouver un navigateur. */
export type NavState = {
  key?: string;
  routeNames?: string[];
  routes?: { state?: NavState }[];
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
