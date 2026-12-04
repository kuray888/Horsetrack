/**
 * Badges à fêter, d'où qu'ils viennent (séance, soin, souvenir, repos) —
 * logique pure, testée. Avant, seul le bandeau de la séance cochée annonçait
 * un badge : obtenu par un soin ou un souvenir, il apparaissait en silence.
 *
 * Clé d'un badge : `${horseId}:${milestoneId}`. `celebrated` vaut null au tout
 * premier passage : tout ce qui est déjà obtenu est alors noté sans fête. Un
 * déblocage en nombre (données relues du serveur après connexion, import) est
 * noté sans fête lui aussi : on ne fête que ce qui vient de se passer.
 */
export const MAX_CELEBRATED_AT_ONCE = 2;

export function pendingCelebrations(
  unlocked: readonly string[],
  celebrated: ReadonlySet<string> | null
): { toCelebrate: string[]; next: Set<string> } {
  if (!celebrated) return { toCelebrate: [], next: new Set(unlocked) };
  const fresh = unlocked.filter((k) => !celebrated.has(k));
  const next = new Set([...celebrated, ...fresh]);
  return { toCelebrate: fresh.length <= MAX_CELEBRATED_AT_ONCE ? fresh : [], next };
}

/** Familles de badges ajoutées par une version (ex. « rosette- », 1.4.0) :
 * ceux déjà mérités au premier calcul après la mise à jour sont notés sans
 * fête — une saison passée ne doit pas s'annoncer comme « nouveau badge ».
 * À appeler une seule fois par famille (cf. MilestoneWatcher). */
export function seedIntroducedBadges(
  unlocked: readonly string[],
  celebrated: ReadonlySet<string> | null,
  prefixes: readonly string[]
): Set<string> | null {
  if (!celebrated) return null;
  const introduced = unlocked.filter((k) => prefixes.some((p) => k.split(":")[1]?.startsWith(p)));
  return new Set([...celebrated, ...introduced]);
}
