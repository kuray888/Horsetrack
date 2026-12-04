import { supabase } from "@/lib/supabase";
import type { ScanDraft } from "@/scan/scanDraft";

/**
 * Appels au scan IA, côté app (cf. apps/api /api/scan). L'IA n'est jamais
 * appelée d'ici : seulement l'API Horsetrack, qui garde la clé, les quotas,
 * l'accord et l'interrupteur d'arrêt.
 */
export type ScanStatus = { available: boolean; consent: boolean; premium: boolean; scansLeft: number; free: boolean };
export type ScanResult =
  | { status: "ok"; draft: ScanDraft; scansLeft: number; free: boolean }
  | { status: "unreadable" | "premium" | "quota" | "consent" | "unavailable" | "offline" | "too_large" };

async function authed(path: string, init: RequestInit = {}): Promise<Response | null> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return null;
    return await fetch(`${process.env.EXPO_PUBLIC_API_URL}/api/scan${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
    });
  } catch {
    return null;
  }
}

export async function getScanStatus(): Promise<ScanStatus | null> {
  const res = await authed("/status");
  if (!res?.ok) return null;
  return (await res.json().catch(() => null)) as ScanStatus | null;
}

export async function sendScanConsent(granted: boolean): Promise<boolean> {
  const res = await authed("/consent", { method: "POST", body: JSON.stringify({ granted }) });
  return !!res?.ok;
}

/** 4 Mo de base64 au plus, comme le serveur. */
export const MAX_SCAN_BASE64 = 4_000_000;

export async function scanDocument(input: { base64: string; lang: "fr" | "en"; today: string }): Promise<ScanResult> {
  if (input.base64.length > MAX_SCAN_BASE64) return { status: "too_large" };
  const res = await authed("", {
    method: "POST",
    body: JSON.stringify({ image: input.base64, mediaType: "image/jpeg", lang: input.lang, today: input.today }),
  });
  if (!res) return { status: "offline" };
  const body = (await res.json().catch(() => null)) as (ScanResult & { status: string }) | null;
  if (!body) return { status: "unavailable" };
  if (body.status === "ok" && "draft" in body && body.draft) return body;
  if (["unreadable", "premium", "quota", "consent", "unavailable"].includes(body.status)) return { status: body.status as "unavailable" };
  return { status: "unavailable" };
}
