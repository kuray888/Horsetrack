import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Lien de désinscription des e-mails de cycle de vie : signé (HMAC-SHA256,
 * secret `EMAIL_UNSUBSCRIBE_SECRET`), pour qu'on ne puisse pas désinscrire
 * quelqu'un d'autre en devinant son identifiant. Sans secret, pas de lien,
 * donc aucun e-mail envoyé (cf. cron/lifecycle-emails).
 */
export function unsubscribeToken(userId: string, secret: string): string {
  return createHmac("sha256", secret).update(`lifecycle-unsubscribe:${userId}`).digest("base64url");
}

export function unsubscribeTokenValid(userId: string, token: string, secret: string | undefined): boolean {
  if (!secret || !userId || !token) return false;
  const a = Buffer.from(token);
  const b = Buffer.from(unsubscribeToken(userId, secret));
  return a.length === b.length && timingSafeEqual(a, b);
}
