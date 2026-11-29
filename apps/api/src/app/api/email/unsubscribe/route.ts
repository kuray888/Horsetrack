import { NextRequest } from "next/server";
import { db } from "@cheval/db";
import { unsubscribeTokenValid } from "@/lib/unsubscribeToken";

/**
 * Désinscription des e-mails de cycle de vie (lien en pied de chaque e-mail,
 * cf. cron/lifecycle-emails). Le lien est signé pour ce compte, sans
 * connexion.
 *
 * GET n'écrit RIEN : il affiche un bouton de confirmation. Les antivirus de
 * messagerie (Outlook SafeLinks…) ouvrent les liens des e-mails reçus ; un
 * GET qui désinscrit désinscrirait tout le monde à son insu. La
 * désinscription se fait en POST : le bouton de la page, ou le bouton
 * « Se désabonner » de la messagerie (RFC 8058, en-tête List-Unsubscribe-Post).
 * Les e-mails demandés (rappels de rendez-vous, fin d'essai) ne sont pas concernés.
 */
function page(content: string, status = 200) {
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Horsetrack</title></head><body style="font-family:-apple-system,system-ui,sans-serif;max-width:32rem;margin:4rem auto;padding:0 1.5rem;line-height:1.5;color:#1c2430"><h1 style="font-size:1.4rem">Horsetrack</h1>${content}</body></html>`;
  return new Response(html, { status, headers: { "content-type": "text/html; charset=utf-8" } });
}

function params(req: NextRequest) {
  return { userId: req.nextUrl.searchParams.get("u") ?? "", token: req.nextUrl.searchParams.get("t") ?? "" };
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export async function GET(req: NextRequest) {
  const { userId, token } = params(req);
  if (!unsubscribeTokenValid(userId, token, process.env.EMAIL_UNSUBSCRIBE_SECRET)) {
    return page("<p>Ce lien de désinscription n'est pas valide.</p>", 400);
  }
  const action = `/api/email/unsubscribe?u=${encodeURIComponent(userId)}&t=${encodeURIComponent(token)}`;
  return page(
    `<p>Ne plus recevoir nos e-mails de conseils (bienvenue, idées, nouvelles) ?</p>` +
      `<form method="post" action="${escape(action)}"><button type="submit" style="font:inherit;padding:.7rem 1.2rem;border-radius:12px;border:0;background:#274c77;color:#fff">Me désinscrire</button></form>`
  );
}

export async function POST(req: NextRequest) {
  const { userId, token } = params(req);
  if (!unsubscribeTokenValid(userId, token, process.env.EMAIL_UNSUBSCRIBE_SECRET)) {
    return page("<p>Ce lien de désinscription n'est pas valide.</p>", 400);
  }
  const user = await db.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (user) {
    await db.lifecycleEmailState.upsert({
      where: { userId },
      create: { userId, optedOutAt: new Date() },
      update: { optedOutAt: new Date() },
    });
  }
  return page("<p>C'est fait : tu ne recevras plus nos e-mails de conseils. Les rappels que tu as programmés dans l'app ne changent pas.</p>");
}
