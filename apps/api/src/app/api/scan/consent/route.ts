import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getUserIdFromRequest } from "@/lib/supabaseAdmin";
import { setScanConsent } from "@/lib/scan/store";

/** Accord (ou retrait) pour l'envoi de photos de documents à l'IA du scan. */
const bodySchema = z.object({ granted: z.boolean() });

export async function POST(req: NextRequest) {
  const userId = await getUserIdFromRequest(req);
  if (!userId) return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  await setScanConsent(userId, parsed.data.granted);
  return NextResponse.json({ ok: true, granted: parsed.data.granted });
}
