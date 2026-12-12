import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";
import { getUserIdFromRequest } from "@/lib/supabaseAdmin";
import { runBrief } from "@/lib/coach/engine";
import { BRIEFS_PER_MONTH } from "@/lib/coach/config";
import { mentionsSymptom, redactPersonalData, vetMessage } from "@/lib/coach/safety";
import { briefRequestSchema } from "@/lib/coach/schemas";
import { coachAccess, coachAvailable, hasCoachConsent, logCall, reserveCall, settleCall } from "@/lib/coach/store";

/**
 * « Dis à Gin ce que tu veux travailler » (Premium, 1.4.0) : le but écrit par
 * le cavalier devient l'axe et la compétence d'un programme « progresser »,
 * plus une phrase qui dit pourquoi. Le programme reste calculé par l'app
 * (jours, durées, difficulté, sécurité). 10 par mois ; un symptôme mène au
 * vétérinaire sans appel au modèle ni quota consommé.
 */
export async function POST(req: NextRequest) {
  const userId = await getUserIdFromRequest(req);
  if (!userId) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });

  const parsed = briefRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  const body = parsed.data;

  if (mentionsSymptom(body.goal)) {
    await logCall({ userId, kind: "brief", status: "medical", usage: null, costUsd: 0 });
    return NextResponse.json({ status: "medical", message: vetMessage(body.lang) });
  }
  if (!(await hasCoachConsent(userId))) return NextResponse.json({ status: "consent" }, { status: 428 });
  // Premium du cavalier lui-même : jamais celui du propriétaire d'un cheval partagé.
  if (!(await coachAccess(userId))) return NextResponse.json({ status: "premium" }, { status: 403 });
  if (!(await coachAvailable())) return NextResponse.json({ status: "unavailable" });
  // Réservé avant l'appel, sous verrou : 10 demandes parallèles ne passent plus sous le quota.
  const slot = await reserveCall(userId, "brief", { monthlyLimit: BRIEFS_PER_MONTH });
  if (!slot.reservationId) return NextResponse.json({ status: "quota" }, { status: 429 });

  const result = await runBrief(new Anthropic(), { ...body, goal: redactPersonalData(body.goal) });
  await settleCall(slot.reservationId, {
    status: result.outcome,
    usage: result.usage,
    costUsd: result.costUsd,
    errorCode: result.errors.join(",").slice(0, 200) || null,
  });
  if (result.value && "medical" in result.value) return NextResponse.json({ status: "medical", message: result.value.medical });
  if (!result.value) return NextResponse.json({ status: "unavailable" });
  return NextResponse.json({ status: "ok", ...result.value });
}
