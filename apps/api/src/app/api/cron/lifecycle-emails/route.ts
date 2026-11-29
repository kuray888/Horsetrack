import { NextRequest, NextResponse } from "next/server";
import { db } from "@cheval/db";
import { secretMatches } from "@/lib/rateLimit";
import { sendEmail } from "@/lib/resend";
import { getAuthEmail } from "@/lib/supabaseAdmin";
import { dueLifecycleEmail, lifecycleEmailContent } from "@/lib/lifecycleEmails";
import { unsubscribeToken } from "@/lib/unsubscribeToken";

/**
 * E-mails de cycle de vie (cf. lib/lifecycleEmails.ts), un passage par jour
 * (.github/workflows/lifecycle-emails-cron.yml, 8 h UTC).
 *
 * Éteint tant que `LIFECYCLE_EMAILS_ENABLED` ne vaut pas "true", et sans
 * `EMAIL_UNSUBSCRIBE_SECRET` (pas de lien de désinscription, pas d'envoi).
 * La table lifecycle_email_state doit exister (emails-cycle-de-vie-2026-11-29.sql).
 *
 * Plafond par passage : le palier gratuit de Resend est de 100 e-mails par
 * jour, partagés avec les rappels de rendez-vous.
 */
const MAX_PER_RUN = 60;

type Row = {
  id: string;
  createdAt: Date;
  horse_name: string | null;
  owns_horse: boolean;
  care_count: number;
  last_activity: Date | null;
  sent: string[] | null;
  opted_out: boolean;
};

export async function GET(req: NextRequest) {
  if (!secretMatches(req.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const secret = process.env.EMAIL_UNSUBSCRIBE_SECRET;
  if (process.env.LIFECYCLE_EMAILS_ENABLED !== "true" || !secret) {
    return NextResponse.json({ enabled: false, sent: 0 });
  }

  // Faits par compte, lus dans les données synchronisées des chevaux
  // possédés (jamais un cheval partagé : son activité est celle d'un autre).
  const rows = await db.$queryRaw<Row[]>`
    with owned as (
      select rp."userId" as uid, h.id as hid, h.name, h."createdAt" as hcreated
      from rider_profiles rp join horses h on h."ownerId" = rp.id
    ),
    activity as (
      select o.uid, max(x.created) as last_activity
      from owned o
      join (
        select "horseId", "createdAt" as created from training_sessions
        union all select "horseId", "createdAt" from appointments
        union all select "horseId", "createdAt" from journal_entries
      ) x on x."horseId" = o.hid
      group by o.uid
    )
    select u.id, u."createdAt",
      (select o.name from owned o where o.uid = u.id order by o.hcreated limit 1) as horse_name,
      exists(select 1 from owned o where o.uid = u.id) as owns_horse,
      (select count(*)::int from appointments a join owned o on o.hid = a."horseId" where o.uid = u.id) as care_count,
      a.last_activity,
      l.sent,
      (l."optedOutAt" is not null) as opted_out
    from users u
    left join activity a on a.uid = u.id
    left join lifecycle_email_state l on l."userId" = u.id
    where l."optedOutAt" is null
      and u."createdAt" > now() - interval '400 days'
    order by u."createdAt" desc
    limit 5000
  `;

  const now = new Date();
  let sent = 0;
  for (const r of rows) {
    if (sent >= MAX_PER_RUN) break;
    const due = dueLifecycleEmail(
      {
        accountCreatedAt: new Date(r.createdAt),
        ownsHorse: r.owns_horse,
        horseName: r.horse_name,
        careCount: Number(r.care_count),
        lastActivityAt: r.last_activity ? new Date(r.last_activity) : null,
        sent: r.sent ?? [],
        optedOut: r.opted_out,
      },
      now
    );
    if (!due) continue;

    // Marqué envoyé AVANT l'envoi (deux passages simultanés n'envoient pas
    // deux fois) ; retiré si l'envoi échoue, pour retenter au passage suivant.
    const previous = r.sent ?? [];
    await db.lifecycleEmailState.upsert({
      where: { userId: r.id },
      create: { userId: r.id, sent: [due.key] },
      update: { sent: { push: due.key } },
    });

    const to = await getAuthEmail(r.id);
    if (!to) continue;
    const unsubscribeUrl = `${req.nextUrl.origin}/api/email/unsubscribe?u=${encodeURIComponent(r.id)}&t=${unsubscribeToken(r.id, secret)}`;
    const { subject, body } = lifecycleEmailContent(due.kind, r.horse_name, unsubscribeUrl);
    // Désinscription en un clic depuis la messagerie (RFC 8058) : Gmail et
    // Apple Mail affichent leur propre bouton, qui envoie un POST.
    const listHeaders = {
      "List-Unsubscribe": `<${unsubscribeUrl}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    };
    if (await sendEmail(to, subject, body, listHeaders)) {
      sent++;
    } else {
      await db.lifecycleEmailState.update({ where: { userId: r.id }, data: { sent: previous } });
    }
  }

  return NextResponse.json({ enabled: true, checked: rows.length, sent });
}
