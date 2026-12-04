import { NextRequest, NextResponse } from "next/server";
import { getUserIdFromRequest } from "@/lib/supabaseAdmin";
import { coachAvailable } from "@/lib/coach/store";
import { hasScanConsent, scanEnabled, scanStatus } from "@/lib/scan/store";

/** Scan IA : disponible, accord donné, scans restants. Aucune donnée envoyée. */
export async function GET(req: NextRequest) {
  const userId = await getUserIdFromRequest(req);
  if (!userId) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  const [coachOn, consent, status] = await Promise.all([coachAvailable(), hasScanConsent(userId), scanStatus(userId)]);
  const available = scanEnabled() && coachOn;
  return NextResponse.json({ available, consent, premium: status.premium, scansLeft: status.left, free: status.free });
}
