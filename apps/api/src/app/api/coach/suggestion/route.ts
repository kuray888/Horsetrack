import Anthropic from "@anthropic-ai/sdk";
import { cachedSuggestionUsable } from "@/lib/coach/language";
import { NextRequest, NextResponse } from "next/server";
import { Prisma, db } from "@cheval/db";
import { getUserIdFromRequest } from "@/lib/supabaseAdmin";
import { runSuggestion } from "@/lib/coach/engine";
import { suggestionRequestSchema, type CoachSuggestion } from "@/lib/coach/schemas";
import { suggestionDay } from "@/lib/coach/validate";
import { canAccessHorse, coachAvailable, coachAccess, hasCoachConsent, reserveCall, settleCall } from "@/lib/coach/store";

/**
 * « Ta prochaine séance » (Premium). L'app envoie les faits, les contraintes
 * et la liste des exercices autorisés, tous calculés par son code, plus la
 * suggestion de repli qu'elle a calculée elle-même.
 *
 * Une suggestion IA par cheval et par jour : la suivante, le même jour, est
 * relue en base. Repos imposé par les contraintes : pas d'appel au modèle.
 * Coach coupé ou plafond atteint : la suggestion du code, avec un statut
 * « unavailable » que l'app affiche proprement.
 */
export async function POST(req: NextRequest) {
  const userId = await getUserIdFromRequest(req);
  if (!userId) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });

  const parsed = suggestionRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  const body = parsed.data;
  const fallback: CoachSuggestion = { ...body.fallback, source: "code" };

  const quotas = await coachAccess(userId);
  if (!quotas) return NextResponse.json({ status: "premium" }, { status: 403 });
  if (!(await hasCoachConsent(userId))) return NextResponse.json({ status: "consent" }, { status: 428 });
  if (!(await canAccessHorse(userId, body.horseId))) return NextResponse.json({ error: "Introuvable" }, { status: 404 });

  const day = suggestionDay(body.facts.today);
  const cached = await db.coachSuggestion.findUnique({ where: { userId_horseId_day: { userId, horseId: body.horseId, day } } });
  // Servie du cache, sauf si elle a été écrite dans une autre langue que celle
  // de l'app (cf. lib/coach/language.ts) : elle est alors refaite, sans compter
  // une idée de plus dans le quota du jour (la ligne existe déjà).
  if (cached && cachedSuggestionUsable(cached.result, body.lang)) {
    return NextResponse.json({ status: "ok", suggestion: cached.result, cached: true });
  }
  const replacing = !!cached;

  if (!(await coachAvailable())) return NextResponse.json({ status: "unavailable", suggestion: fallback });

  let suggestion: CoachSuggestion = fallback;
  if (!body.constraints.restRequired) {
    const today = await db.coachSuggestion.count({ where: { userId, day } });
    if (!replacing && today >= quotas.suggestionHorsesPerDay) return NextResponse.json({ status: "quota", suggestion: fallback });

    // Réservé avant l'appel, sous verrou (plafonds par compte : cf. reserveCall).
    const slot = await reserveCall(userId, "suggestion");
    if (!slot.reservationId) return NextResponse.json({ status: slot.reason === "daily" ? "quota" : "unavailable", suggestion: fallback });
    const result = await runSuggestion(new Anthropic(), body);
    await settleCall(slot.reservationId, {
      status: result.outcome,
      usage: result.usage,
      costUsd: result.costUsd,
      errorCode: result.errors.join(",").slice(0, 200) || null,
    });
    // Erreur réseau ou API : rien n'est gardé, la suivante pourra réessayer.
    if (result.outcome === "error") return NextResponse.json({ status: "unavailable", suggestion: fallback });
    suggestion = result.value;
  }

  // La langue est gardée avec l'idée, pour la relire dans la bonne langue.
  const previous = (cached?.result as { regenerations?: number } | null)?.regenerations ?? 0;
  const stored = { ...suggestion, lang: body.lang, regenerations: replacing ? previous + 1 : 0 };
  try {
    if (replacing) {
      await db.coachSuggestion.update({ where: { userId_horseId_day: { userId, horseId: body.horseId, day } }, data: { result: stored } });
    } else {
      await db.coachSuggestion.create({ data: { userId, horseId: body.horseId, day, result: stored } });
    }
  } catch (e) {
    // Deux demandes simultanées : la première gagne, sa réponse est relue.
    if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
  }
  return NextResponse.json({ status: "ok", suggestion });
}
