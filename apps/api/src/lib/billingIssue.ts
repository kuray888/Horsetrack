/**
 * Échec de paiement d'un abonnement (événement RevenueCat BILLING_ISSUE,
 * décision du 2026-11-29) : un abonné qui VEUT payer mais dont la carte a
 * expiré est le désabonnement le plus évitable. E-mail transactionnel (il
 * concerne son abonnement, sans lien de désinscription), une fois par
 * incident (déduplication des événements du webhook). Le délai de grâce
 * (App Store Connect) garde l'accès pendant que l'abonné corrige.
 */
export function billingIssueEmail(store: string | undefined): { subject: string; body: string } {
  const google = store === "PLAY_STORE";
  const where = google
    ? "Google Play › Paiements et abonnements › Abonnements, ou https://play.google.com/store/account/subscriptions"
    : "Réglages › ton nom › Abonnements sur ton iPhone, ou https://apps.apple.com/account/subscriptions";
  return {
    subject: "Ton paiement Horsetrack Premium n'est pas passé",
    body:
      `Bonjour,\n\n${google ? "Google Play" : "Apple"} n'a pas pu renouveler ton abonnement Horsetrack Premium ` +
      `(carte expirée ou refusée, le plus souvent).\n\n` +
      `Pour garder tes rappels de soins et tout Premium, mets à jour ton moyen de paiement : ${where}.\n\n` +
      `Tes données ne bougent pas, quoi qu'il arrive.\n\n—\nHorsetrack · horsetrack.fr`,
  };
}
