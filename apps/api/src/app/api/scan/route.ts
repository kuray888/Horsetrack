import Anthropic from "@anthropic-ai/sdk";
import { NextRequest, NextResponse } from "next/server";
import { getUserIdFromRequest } from "@/lib/supabaseAdmin";
import { coachAvailable } from "@/lib/coach/store";
import { scanRequestSchema } from "@/lib/scan/schemas";
import { runScan } from "@/lib/scan/engine";
import { hasScanConsent, reserveScan, scanEnabled, settleScan } from "@/lib/scan/store";
import { isPremiumUser } from "@/lib/coach/store";

/**
 * Scan IA d'un document (1.4.0) : la photo est lue, jamais stockée, et un
 * brouillon revient à l'app, qui remplit ses formulaires existants. 3 scans
 * offerts à un compte gratuit, puis Premium (403 « premium » : l'app ouvre le
 * paywall) ; accord exigé (428) ; même interrupteur et même plafond de
 * dépense que le coach.
 */
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const userId = await getUserIdFromRequest(req);
  if (!userId) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  const parsed = scanRequestSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Requête invalide" }, { status: 400 });

  if (!(await hasScanConsent(userId))) return NextResponse.json({ status: "consent" }, { status: 428 });
  if (!scanEnabled() || !(await coachAvailable())) return NextResponse.json({ status: "unavailable" });

  const premium = await isPremiumUser(userId);
  const reservation = await reserveScan(userId, premium);
  if (!reservation.reservationId) {
    return NextResponse.json({ status: reservation.allowance.free ? "premium" : "quota", scansLeft: 0 }, { status: reservation.allowance.free ? 403 : 429 });
  }

  let result;
  try {
    result = await runScan(new Anthropic(), parsed.data);
  } catch (e) {
    await settleScan(reservation.reservationId, { status: "error", usage: null, costUsd: 0, errorCode: "exception" });
    throw e;
  }
  await settleScan(reservation.reservationId, { status: result.outcome, usage: result.usage, costUsd: result.costUsd, errorCode: result.error });
  if (result.outcome === "error") return NextResponse.json({ status: "unavailable" });
  return NextResponse.json({
    status: result.draft ? "ok" : "unreadable",
    draft: result.draft,
    scansLeft: Math.max(0, reservation.allowance.left - 1),
    free: reservation.allowance.free,
  });
}
