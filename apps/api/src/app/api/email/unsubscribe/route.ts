import { NextRequest } from "next/server";
import { db } from "@cheval/db";
import { unsubscribeTokenValid } from "@/lib/unsubscribeToken";

/**
 * Désinscription des e-mails de cycle de vie (lien en pied de chaque e-mail,
 * cf. cron/lifecycle-emails). Un clic suffit, sans connexion : le lien est
 * signé pour ce compte. Les e-mails liés au compte (rappels de rendez-vous
 * demandés, fin d'essai) ne sont pas concernés.
 */
function page(message: string, status = 200) {
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Horsetrack</title></head><body style="font-family:-apple-system,system-ui,sans-serif;max-width:32rem;margin:4rem auto;padding:0 1.5rem;line-height:1.5;color:#1c2430"><h1 style="font-size:1.4rem">Horsetrack</h1><p>${message}</p></body></html>`;
  return new Response(html, { status, headers: { "content-type": "text/html; charset=utf-8" } });
}

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get("u") ?? "";
  const token = req.nextUrl.searchParams.get("t") ?? "";
  if (!unsubscribeTokenValid(userId, token, process.env.EMAIL_UNSUBSCRIBE_SECRET)) {
    return page("Ce lien de désinscription n'est pas valide.", 400);
  }
  const user = await db.user.findUnique({ where: { id: userId }, select: { id: true } });
  if (user) {
    await db.lifecycleEmailState.upsert({
      where: { userId },
      create: { userId, optedOutAt: new Date() },
      update: { optedOutAt: new Date() },
    });
  }
  return page("C'est fait : tu ne recevras plus nos e-mails de conseils. Les rappels que tu as programmés dans l'app ne changent pas.");
}
