/**
 * Besoins choisis à l'onboarding (écran « De quoi as-tu besoin ? », 1.4.0) —
 * logique pure, testée. Ils servent à :
 * - ouvrir la première action la plus utile (soin ou séance), sans la choisir
 *   à la place du cavalier ;
 * - composer l'écran de résultat « Voici le suivi de … » ;
 * - mettre en tête du paywall le bénéfice qui répond au premier besoin.
 * Rien n'est envoyé au serveur ; l'analytics ne reçoit que les identifiants.
 */
import type { BenefitId } from "@/subscription/paywallLogic";

export type OnboardingNeed = "care" | "training" | "competition" | "budget" | "team";

/** Ordre d'affichage (et de priorité). */
export const NEEDS: readonly OnboardingNeed[] = ["care", "training", "competition", "budget", "team"];

export function toggleNeed(current: OnboardingNeed[], need: OnboardingNeed): OnboardingNeed[] {
  const next = current.includes(need) ? current.filter((n) => n !== need) : [...current, need];
  return NEEDS.filter((n) => next.includes(n));
}

export function reviveNeeds(raw: unknown): OnboardingNeed[] {
  if (!Array.isArray(raw)) return [];
  return NEEDS.filter((n) => raw.includes(n));
}

/** Carte ouverte d'office sur l'écran de première action. */
export function firstActionKindFor(needs: OnboardingNeed[]): "care" | "session" | null {
  if (needs.includes("care")) return "care";
  if (needs.includes("training")) return "session";
  // Concours seul : le rendez-vous, où le concours est proposé en tête.
  if (needs.includes("competition")) return "care";
  return null;
}

/** Bénéfice Premium à mettre en tête du paywall : celui du premier besoin
 * qui a une part payante (les séances, gratuites, renvoient au coach). */
export function leadBenefitFor(needs: OnboardingNeed[]): BenefitId | null {
  // L'entraînement passe devant (décision du 2026-12-11) : les programmes
  // sont la fonction mise en avant ; seul un concours coché la précède.
  if (needs.includes("training") && !needs.includes("competition")) return "coach";
  if (needs.includes("care")) return "reminders";
  if (needs.includes("competition")) return "competitions";
  if (needs.includes("budget")) return "budget";
  if (needs.includes("team")) return "sharing";
  if (needs.includes("training")) return "coach";
  return null;
}

/** Accès réel, à dire sur la carte : `free` (tout est gratuit), `partial`
 * (une part offerte, le reste Premium), `premium`. Doit rester vrai par
 * rapport aux limites du gratuit (subscription/logic.ts, rls.sql). */
export type FeatureAccess = "free" | "partial" | "premium";

export type ResultFeature = { need: OnboardingNeed; access: FeatureAccess };

const ACCESS: Record<OnboardingNeed, FeatureAccess> = {
  // 1 rappel à la fois en gratuit (FREE_ACTIVE_REMINDERS), illimités en Premium.
  care: "partial",
  // Planning, journal et séance en direct : gratuits pour tous. Commencer un
  // programme : Premium pour un nouveau compte gratuit (gratuit resserré,
  // décision du 2026-12-11) — et l'onboarding ne voit que de nouveaux comptes.
  training: "partial",
  // Un concours dans l'agenda est gratuit ; le détail épreuve par épreuve
  // (concours multi-épreuves) est Premium.
  competition: "partial",
  // Dépenses de base gratuites, budget complet Premium.
  budget: "partial",
  // Une personne invitée par cheval en lecture seule, gratuitement ; les rôles
  // qui écrivent (coach, groom, co-propriétaire) sont Premium.
  team: "partial",
};

/** Cartes de l'écran de résultat : une par besoin choisi ; soins et séances
 * si le cavalier a passé la question. */
export function resultFeatures(needs: OnboardingNeed[]): ResultFeature[] {
  const shown = needs.length > 0 ? needs : (["care", "training"] as OnboardingNeed[]);
  return NEEDS.filter((n) => shown.includes(n)).map((need) => ({ need, access: ACCESS[need] }));
}
