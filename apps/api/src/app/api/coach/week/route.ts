import { weekStartAllowed } from "@/lib/coach/validate";
import { weekCacheDecision, type StoredWeek } from "@/lib/coach/weekCache";
import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";
import { Prisma, db } from "@cheval/db";
import { getUserIdFromRequest } from "@/lib/supabaseAdmin";
import { runWeek } from "@/lib/coach/engine";
import { weekRequestSchema, type CoachSuggestion } from "@/lib/coach/schemas";
import { canAccessHorse, coachAvailable, coachAccess, hasCoachConsent, reserveCall, settleCall } from "@/lib/coach/store";

/**
 * La semaine préparée par le coach (Premium, 1.4.0). L'app envoie les jours
 * de séance qu'elle a choisis, chacun avec ses contraintes et sa séance de
 * repli calculées par son code, plus la liste des exercices autorisés. Le
 * coach compose une semaine cohérente et explique chaque jour ; chaque jour
 * est revérifié (engine.ts, runWeek).
 *
 * Une fois par cheval et par semaine : rangée dans coachSuggestion sous la
 * clé « week:AAAA-MM-JJ » (lundi), relue ensuite — aucune migration. Quota :
 * autant de chevaux par semaine que de suggestions par jour. Coach coupé,
 * plafond atteint ou erreur : le plan du code, statut « unavailable ».
 */
export async function POST(req: NextRequest) {
  const userId = await getUserIdFromRequest(req);
  if (!userId) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });

  const parsed = weekRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  const body = parsed.data;
  if (!weekStartAllowed(body.weekStart)) return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  const fallback: CoachSuggestion[] = body.days.map((d) => ({ ...d.fallback, source: "code" }));

  const quotas = await coachAccess(userId);
  if (!quotas) return NextResponse.json({ status: "premium" }, { status: 403 });
  if (!(await hasCoachConsent(userId))) return NextResponse.json({ status: "consent" }, { status: 428 });
  if (!(await canAccessHorse(userId, body.horseId))) return NextResponse.json({ error: "Introuvable" }, { status: 404 });

  const day = `week:${body.weekStart}`;
  const dates = body.days.map((d) => d.targetDate).join(",");
  const cached = await db.coachSuggestion.findUnique({ where: { userId_horseId_day: { userId, horseId: body.horseId, day } } });
  const stored = cached?.result as StoredWeek | undefined;
  // Relue telle quelle si la langue et les jours n'ont pas changé, ou si elle
  // a déjà été refaite assez de fois cette semaine (cf. lib/coach/weekCache.ts).
  if (stored?.days && weekCacheDecision(stored, body.lang, dates) === "serve") {
    return NextResponse.json({ status: "ok", days: stored.days, cached: true });
  }
  const replacing = !!cached;

  if (!(await coachAvailable())) return NextResponse.json({ status: "unavailable", days: fallback });
  if (!replacing) {
    const thisWeek = await db.coachSuggestion.count({ where: { userId, day } });
    if (thisWeek >= quotas.suggestionHorsesPerDay) return NextResponse.json({ status: "quota", days: fallback });
  }

  // Réservé avant l'appel, sous verrou (plafonds par compte : cf. reserveCall).
  const slot = await reserveCall(userId, "week");
  if (!slot.reservationId) return NextResponse.json({ status: slot.reason === "daily" ? "quota" : "unavailable", days: fallback });
  const result = await runWeek(new Anthropic(), body);
  await settleCall(slot.reservationId, {
    status: result.outcome,
    usage: result.usage,
    costUsd: result.costUsd,
    errorCode: result.errors.join(",").slice(0, 200) || null,
  });
  if (result.outcome === "error") return NextResponse.json({ status: "unavailable", days: fallback });

  const record: StoredWeek = { lang: body.lang, dates, days: result.value, regenerations: replacing ? (stored?.regenerations ?? 0) + 1 : 0 };
  try {
    if (replacing) {
      await db.coachSuggestion.update({ where: { userId_horseId_day: { userId, horseId: body.horseId, day } }, data: { result: record } });
    } else {
      await db.coachSuggestion.create({ data: { userId, horseId: body.horseId, day, result: record } });
    }
  } catch (e) {
    if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
  }
  return NextResponse.json({ status: "ok", days: result.value });
}
