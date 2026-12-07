/**
 * Propriétés de `app_crashed` : de quoi compter et regrouper les plantages
 * dans PostHog (aucune clé Sentry n'a jamais été renseignée dans un build,
 * cf. lib/crashLog.ts). Le message d'erreur n'est JAMAIS envoyé : il peut
 * contenir un nom de cheval ou une saisie. Seuls partent le type d'erreur
 * et l'emplacement dans le code (fonction et position dans le bundle, à
 * relire avec la version de l'app). Logique pure, testée.
 */
export type CrashSource = "render" | "global";

export function crashEventProps(
  crash: { name?: string | null; message: string; stack: string | null; isFatal: boolean },
  source: CrashSource
): { fatal: boolean; source: CrashSource; error_name: string; frame: string } {
  const name = crash.name && /^[A-Za-z]{1,40}$/.test(crash.name) ? crash.name : "Error";
  return { fatal: crash.isFatal, source, error_name: name, frame: firstFrame(crash.stack) };
}

function firstFrame(stack: string | null): string {
  if (!stack) return "unknown";
  for (const raw of stack.split("\n")) {
    const line = raw.trim();
    if (!line.startsWith("at ")) continue;
    const fn = /^at\s+([A-Za-z0-9_$.<>]+)/.exec(line)?.[1] ?? "anonymous";
    const loc = /:(\d+:\d+)\)?$/.exec(line)?.[1];
    return loc ? `${fn.slice(0, 60)}@${loc}` : fn.slice(0, 60);
  }
  return "unknown";
}
