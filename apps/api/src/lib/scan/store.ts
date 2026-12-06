import { db } from "@cheval/db";
import { COACH_MODEL } from "@/lib/coach/config";
import { toMicros, type CoachUsage } from "@/lib/coach/cost";
import { isPremiumUser, monthStart } from "@/lib/coach/store";
import { scanAllowance } from "./allowance";

/**
 * Base du scan IA : il partage le journal des appels du coach (table
 * coach_calls, `kind` = "scan"), donc son interrupteur et son plafond de
 * dépense mensuel. Le journal ne garde que des compteurs : jamais la photo
 * ni ce qu'elle contient.
 *
 * Accord : une ligne `kind` = "scan_consent" (statut "granted" / "revoked") ;
 * la dernière fait foi. Pas de colonne de plus dans la base.
 */
const COUNTED = ["ok", "refusal"];

/** Interrupteur propre au scan (en plus de celui du coach) : il reste
 * éteint tant que la Politique de confidentialité et les étiquettes des
 * stores ne mentionnent pas l'envoi de photos (cf.
 * docs/scan-ia-confidentialite-proposition.md). SCAN_ENABLED=1 sur Vercel. */
export function scanEnabled(): boolean {
  return process.env.SCAN_ENABLED === "1";
}
const PENDING_TTL_MS = 3 * 60_000;

export async function hasScanConsent(userId: string): Promise<boolean> {
  const last = await db.coachCall.findFirst({ where: { userId, kind: "scan_consent" }, orderBy: { createdAt: "desc" }, select: { status: true } });
  return last?.status === "granted";
}

export async function setScanConsent(userId: string, granted: boolean): Promise<void> {
  await db.coachCall.create({ data: { userId, kind: "scan_consent", model: COACH_MODEL, status: granted ? "granted" : "revoked" } });
}

export async function scanStatus(userId: string) {
  const premium = await isPremiumUser(userId);
  const [usedThisMonth, usedEver] = await Promise.all([
    db.coachCall.count({ where: { userId, kind: "scan", status: { in: COUNTED }, createdAt: { gte: monthStart() } } }),
    premium ? Promise.resolve(0) : db.coachCall.count({ where: { userId, kind: "scan", status: { in: COUNTED } } }),
  ]);
  return { premium, ...scanAllowance({ premium, usedThisMonth, usedEver }) };
}

/** Réserve un scan sous verrou (cf. coach/store.ts reserveQuestion). */
export async function reserveScan(userId: string, premium: boolean, now: Date = new Date()) {
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`select pg_advisory_xact_lock(hashtextextended(${"scan:" + userId}, 0))`;
    const counted = {
      userId,
      kind: "scan",
      OR: [{ status: { in: COUNTED } }, { status: "pending", createdAt: { gte: new Date(now.getTime() - PENDING_TTL_MS) } }],
    };
    const [usedThisMonth, usedEver] = await Promise.all([
      tx.coachCall.count({ where: { ...counted, createdAt: { gte: monthStart(now) } } }),
      premium ? Promise.resolve(0) : tx.coachCall.count({ where: counted }),
    ]);
    const allowance = scanAllowance({ premium, usedThisMonth, usedEver });
    if (!allowance.allowed) return { allowance, reservationId: null as string | null };
    const row = await tx.coachCall.create({ data: { userId, kind: "scan", model: COACH_MODEL, status: "pending" }, select: { id: true } });
    return { allowance, reservationId: row.id as string | null };
  });
}

export async function settleScan(reservationId: string, input: { status: string; usage: CoachUsage | null; costUsd: number; errorCode: string | null }) {
  await db.coachCall
    .update({
      where: { id: reservationId },
      data: {
        status: input.status,
        inputTokens: input.usage?.input_tokens ?? 0,
        outputTokens: input.usage?.output_tokens ?? 0,
        cacheReadTokens: input.usage?.cache_read_input_tokens ?? 0,
        cacheWriteTokens: input.usage?.cache_creation_input_tokens ?? 0,
        costMicros: toMicros(input.costUsd),
        errorCode: input.errorCode,
      },
    })
    .catch((e) => console.warn("[scan] clôture impossible", e));
}
