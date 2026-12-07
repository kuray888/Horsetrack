/**
 * Propriétés de `session_created`. Une saisie répétée (série, plusieurs
 * chevaux) crée une séance par occurrence, et donc autant d'événements :
 * `batch_index` = 0 compte les saisies, `source` dit d'où vient la séance.
 * Sans ces propriétés, PostHog additionnait séances prévues, faites et
 * répétitions (« 1 492 séances créées » du 07/12). Logique pure, testée.
 */
export type SessionSource =
  | "form" // formulaire de séance (Accueil, Planning, fiche du cheval)
  | "quick_add" // « Ma séance habituelle » du « + »
  | "onboarding" // première action de l'onboarding
  | "plan_week" // « Planifier ma semaine »
  | "coach" // séance proposée par le coach
  | "library" // exercice de la bibliothèque
  | "duplicate" // séance dupliquée à J+7
  | "ride"; // séance en direct enregistrée

export type SessionCreateMeta = {
  source: SessionSource;
  /** Nombre de séances créées par la même saisie (1 par défaut). */
  batchSize?: number;
  /** Place de cette séance dans la saisie, à partir de 0. */
  batchIndex?: number;
  /** Saisie répétée dans le temps (série). */
  recurring?: boolean;
};

export function sessionCreatedProps(
  session: { completed: boolean; activityType: string },
  meta: SessionCreateMeta
): Record<string, string | number | boolean> {
  return {
    completed: session.completed,
    activity: session.activityType,
    source: meta.source,
    batch_size: meta.batchSize ?? 1,
    batch_index: meta.batchIndex ?? 0,
    recurring: !!meta.recurring,
  };
}
