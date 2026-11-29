/**
 * E-mails de cycle de vie (audit du 2026-11-29) : bienvenue, premier soin à
 * J3, retour après 14 jours sans rien noter. C'est le seul moyen de joindre
 * un cavalier qui n'a pas autorisé les notifications. Logique pure, testée
 * (lifecycleEmails.test.ts) ; l'envoi est dans /api/cron/lifecycle-emails.
 *
 * Règles (une seule politique, cf. CLAUDE.md § Relances) :
 * - Au plus UN e-mail par personne et par passage (passage quotidien).
 * - Chaque e-mail une seule fois (`sent`) ; le retour une fois par période
 *   d'inactivité (clé datée du dernier jour actif), et seulement entre 14 et
 *   60 jours sans rien noter : au-delà, on ne relance plus.
 * - Jamais à qui s'est désinscrit ; chaque e-mail porte le lien pour le
 *   faire. La fin d'essai a déjà son e-mail (trialLifecycle côté app).
 * - L'activité est lue dans les données synchronisées (séances, soins,
 *   souvenirs des chevaux possédés) : aucun suivi d'ouverture.
 */

export type LifecycleFacts = {
  accountCreatedAt: Date;
  ownsHorse: boolean;
  horseName: string | null;
  /** Soins notés sur les chevaux possédés. */
  careCount: number;
  /** Dernière séance, soin ou souvenir noté sur un cheval possédé. */
  lastActivityAt: Date | null;
  sent: readonly string[];
  optedOut: boolean;
};

export type LifecycleEmail = { key: string; kind: "welcome" | "first_care" | "comeback" };

const DAY_MS = 86_400_000;
const days = (from: Date, to: Date) => (to.getTime() - from.getTime()) / DAY_MS;

export function dueLifecycleEmail(f: LifecycleFacts, now: Date = new Date()): LifecycleEmail | null {
  if (f.optedOut) return null;
  const age = days(f.accountCreatedAt, now);

  if (age <= 2 && !f.sent.includes("welcome")) return { key: "welcome", kind: "welcome" };

  if (age >= 3 && age <= 6 && f.ownsHorse && f.careCount === 0 && !f.sent.includes("first_care")) {
    return { key: "first_care", kind: "first_care" };
  }

  if (f.ownsHorse && f.lastActivityAt && age >= 14) {
    const idle = days(f.lastActivityAt, now);
    const key = `comeback:${f.lastActivityAt.toISOString().slice(0, 10)}`;
    if (idle >= 14 && idle <= 60 && !f.sent.includes(key)) return { key, kind: "comeback" };
  }
  return null;
}

/** Objet et texte (français : le marché de l'app). `unsubscribeUrl` est
 * obligatoire : sans lien de désinscription, rien ne part. */
export function lifecycleEmailContent(
  kind: LifecycleEmail["kind"],
  horseName: string | null,
  unsubscribeUrl: string
): { subject: string; body: string } {
  const horse = horseName ?? "ton cheval";
  const footer = `\n\n—\nHorsetrack · horsetrack.fr\nTu ne veux plus recevoir ces e-mails ? ${unsubscribeUrl}`;
  switch (kind) {
    case "welcome":
      return {
        subject: "Bienvenue sur Horsetrack",
        body:
          `Bonjour,\n\nMerci d'avoir créé ton compte. Trois gestes suffisent pour que l'app travaille pour toi :\n\n` +
          `1. Planifie la prochaine séance de ${horse} : tu la retrouves sur l'Accueil.\n` +
          `2. Note le prochain vétérinaire, maréchal ou vaccin : l'app te le rappelle.\n` +
          `3. Ajoute une photo : la fiche de ${horse} prend vie.\n\n` +
          `Une question, une idée ? Réponds simplement à cet e-mail.` +
          footer,
      };
    case "first_care":
      return {
        subject: `Le prochain soin de ${horse}, noté en 20 secondes`,
        body:
          `Bonjour,\n\nVaccin, vermifuge, maréchal, ostéo : note la prochaine date de ${horse} dans Horsetrack ` +
          `et l'app te prévient avant. Plus besoin de fouiller le carnet ou les messages.\n\n` +
          `Ouvre l'app, touche « + » puis « Soin ».` +
          footer,
      };
    case "comeback":
      return {
        subject: `Des nouvelles de ${horse} ?`,
        body:
          `Bonjour,\n\nÇa fait deux semaines que rien n'a été noté pour ${horse}. ` +
          `Une séance, une balade, un soin : en le notant, tu gardes la série de la semaine et l'historique complet.\n\n` +
          `Ouvre l'app quand tu veux, tout est là où tu l'as laissé.` +
          footer,
      };
  }
}
