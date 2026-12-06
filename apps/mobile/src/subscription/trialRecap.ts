/**
 * Carte « Ton mois Premium » de l'Accueil, les 3 derniers jours de l'essai
 * (audit du 2026-11-29). La fin d'essai est l'instant où se joue la
 * conversion : la notification 2 jours avant (trialLifecycle.ts) prévient,
 * cette carte rappelle ce que l'essai a apporté. Logique pure, testée
 * (trialRecap.test.ts).
 *
 * Règles :
 * - Uniquement des faits enregistrés pendant l'essai (séances faites, soins
 *   notés, souvenirs), jamais de chiffre inventé ; une ligne à zéro n'est
 *   pas montrée.
 * - Essai d'un abonnement qui continuera (`willRenew` différent de false) :
 *   la carte ne s'affiche que s'il y a quelque chose à rappeler, et dit que
 *   Premium continue tout seul. Aucun bouton d'achat (il n'y a rien à
 *   acheter).
 * - Essai qui s'arrêtera (renouvellement coupé, ou essai offert par code,
 *   `billingPeriod: null`) : la carte dit la date de fin et propose
 *   « Garder Premium » (paywall `trial_ending`), même sans activité.
 * - Jamais pour un Premium offert (`promotional`) ni un abonnement actif.
 */

type Dated = { date: Date; horseId: string | null };
type SessionLike = Dated & { completed: boolean };

export const TRIAL_RECAP_DAYS = 3;
const DAY_MS = 86_400_000;
/** Durée retenue pour dater le début de l'essai (essai d'un mois). */
const TRIAL_LENGTH_DAYS = 31;

export type TrialRecap = {
  endsAt: Date;
  /** Jours pleins restants (0 = se termine aujourd'hui). */
  daysLeft: number;
  /** L'abonnement continuera après l'essai sans rien faire. */
  renews: boolean;
  sessions: number;
  care: number;
  memories: number;
};

export function trialRecap(input: {
  status: string;
  trialEndsAt: string | null;
  billingPeriod: string | null;
  promotional?: boolean;
  willRenew?: boolean;
  /** Chevaux à soi : un cheval partagé raconte l'activité de quelqu'un d'autre. */
  ownHorseIds: ReadonlySet<string>;
  sessions: SessionLike[];
  appointments: Dated[];
  journal: Dated[];
  now?: Date;
}): TrialRecap | null {
  const now = input.now ?? new Date();
  if (input.status !== "trialing" || !input.trialEndsAt || input.promotional) return null;
  const endsAt = new Date(input.trialEndsAt);
  if (Number.isNaN(endsAt.getTime()) || endsAt <= now) return null;
  const msLeft = endsAt.getTime() - now.getTime();
  if (msLeft > TRIAL_RECAP_DAYS * DAY_MS) return null;

  const start = new Date(endsAt.getTime() - TRIAL_LENGTH_DAYS * DAY_MS);
  const inTrial = (x: Dated) => !!x.horseId && input.ownHorseIds.has(x.horseId) && x.date >= start && x.date <= now;
  const sessions = input.sessions.filter((s) => s.completed && inTrial(s)).length;
  const care = input.appointments.filter(inTrial).length;
  const memories = input.journal.filter(inTrial).length;

  const renews = input.billingPeriod !== null && input.willRenew !== false;
  if (renews && sessions + care + memories === 0) return null;
  return { endsAt, daysLeft: Math.floor(msLeft / DAY_MS), renews, sessions, care, memories };
}
