import type { Lang } from "@/i18n";
import { supabase } from "@/lib/supabase";
import { hasCoachConsent, loadCoachConsent } from "@/coach/consent";
import type { CoachSuggestion } from "@/coach/suggestion";
import type { MonthFacts, RecordsFacts } from "@/coach/facts";

/**
 * Appels au coach, côté app (cf. apps/api /api/coach/*). L'IA n'est jamais
 * appelée d'ici : seulement l'API Horsetrack, qui garde la clé, les quotas
 * et l'interrupteur d'arrêt.
 */

export type CoachStatus = {
  available: boolean;
  premium: boolean;
  questionsLeft: number;
  questionsLimit: number;
  /** Absent d'un serveur plus ancien : l'app n'écrit alors aucun nombre. */
  summaryHorsesPerMonth?: number;
  /** Compte gratuit : questions offertes restantes (null pour un Premium,
   * absent d'un serveur plus ancien), cf. coach/coachGate.ts. */
  freeQuestionsLeft?: number | null;
};

/** Pas d'accord pour l'IA : rien n'a été envoyé (cf. coach/consent.ts). */
const NO_CONSENT = Symbol("no-consent");

/** `/status` ne transmet aucune donnée du cheval : il peut être lu sans accord.
 * Tout le reste envoie le carnet à l'IA et exige l'accord de l'utilisateur. */
async function call(path: string, init: RequestInit = {}): Promise<Response | null | typeof NO_CONSENT> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return null;
    if (path !== "/status" && path !== "/consent") {
      await loadCoachConsent();
      if (!hasCoachConsent(data.session?.user.id)) return NO_CONSENT;
    }
    const send = () =>
      fetch(`${process.env.EXPO_PUBLIC_API_URL}/api/coach${path}`, {
        ...init,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
      });
    const res = await send();
    // Le serveur garde lui aussi l'accord (428) : celui donné sur cet appareil
    // avant que le serveur ne le retienne lui est renvoyé, puis on réessaie.
    if (res.status === 428 && path !== "/consent") {
      const synced = await fetch(`${process.env.EXPO_PUBLIC_API_URL}/api/coach/consent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ granted: true }),
      });
      if (synced.ok) return await send();
    }
    return res;
  } catch {
    return null;
  }
}

/** Transmet au serveur l'accord donné ou retiré (best-effort : un échec réseau
 * est rattrapé au premier appel refusé par le serveur, cf. `call`). */
export async function syncCoachConsent(granted: boolean): Promise<void> {
  await call("/consent", { method: "POST", body: JSON.stringify({ granted }) });
}

async function json<T>(res: Response | null | typeof NO_CONSENT): Promise<T | null> {
  if (!res || res === NO_CONSENT) return null;
  return ((await res.json().catch(() => null)) as T | null) ?? null;
}

export async function fetchCoachStatus(): Promise<CoachStatus | null> {
  const res = await call("/status");
  return res && res !== NO_CONSENT && res.ok ? json<CoachStatus>(res) : null;
}

/** status : ok (réponse du coach ou repli), unavailable (coach en pause),
 * quota, premium, network. La suggestion est toujours présente sauf
 * « premium » et « network ». */
export type SuggestionResponse = {
  status: "ok" | "unavailable" | "quota" | "premium" | "network" | "consent";
  suggestion: CoachSuggestion | null;
};

export async function requestSuggestion(body: unknown): Promise<SuggestionResponse> {
  const res = await call("/suggestion", { method: "POST", body: JSON.stringify(body) });
  if (res === NO_CONSENT) return { status: "consent", suggestion: null };
  if (!res) return { status: "network", suggestion: null };
  if (res.status === 403) return { status: "premium", suggestion: null };
  const data = await json<{ status: SuggestionResponse["status"]; suggestion: CoachSuggestion }>(res);
  if (!data) return { status: "network", suggestion: null };
  return { status: data.status, suggestion: data.suggestion ?? null };
}

export type AnswerResponse =
  | { status: "ok"; answer: string; found: boolean; medical: boolean; questionsLeft?: number; sources?: string[] }
  | { status: "unavailable" | "quota" | "premium" | "network" | "error" | "consent" };

/** `previous` : deux échanges au plus, du plus ancien au plus récent, pour
 * une question de suite (« et pour un poney ? »). */
export async function askCoach(
  lang: Lang,
  question: string,
  records: RecordsFacts,
  previous: { question: string; answer: string }[] = []
): Promise<AnswerResponse> {
  const res = await call("/question", { method: "POST", body: JSON.stringify({ lang, question, records, previous }) });
  if (res === NO_CONSENT) return { status: "consent" };
  if (!res) return { status: "network" };
  if (res.status === 403) return { status: "premium" };
  if (res.status === 429) return { status: "quota" };
  // Requête refusée (400, 404…) ou panne du serveur : ce n'est pas un
  // problème de connexion, l'app ne doit pas dire « Pas de connexion ».
  if (!res.ok) return { status: "error" };
  const data = await json<AnswerResponse>(res);
  return data ?? { status: "network" };
}

export type SummaryStatus = "NONE" | "PENDING" | "SUBMITTED" | "DONE" | "FAILED" | "unavailable" | "quota" | "premium" | "network" | "consent";

export async function requestMonthSummary(
  horseId: string,
  month: string,
  lang: Lang,
  facts: MonthFacts
): Promise<{ status: SummaryStatus; summary: string | null }> {
  const res = await call("/summary", { method: "POST", body: JSON.stringify({ horseId, month, lang, facts }) });
  if (res === NO_CONSENT) return { status: "consent", summary: null };
  if (!res) return { status: "network", summary: null };
  if (res.status === 403) return { status: "premium", summary: null };
  const data = await json<{ status: SummaryStatus; summary: string | null }>(res);
  return data ?? { status: "network", summary: null };
}

/** Semaine composée par le coach (Premium, 1.4.0) : les séances de chaque
 * jour, revérifiées par le serveur. `days` est toujours présent sauf
 * « premium », « consent » et « network » (l'app garde alors son plan). */
export type WeekResponse = {
  status: "ok" | "unavailable" | "quota" | "premium" | "network" | "consent";
  days: CoachSuggestion[];
};

export async function requestCoachWeek(body: unknown): Promise<WeekResponse> {
  const res = await call("/week", { method: "POST", body: JSON.stringify(body) });
  if (res === NO_CONSENT) return { status: "consent", days: [] };
  if (!res) return { status: "network", days: [] };
  if (res.status === 403) return { status: "premium", days: [] };
  if (!res.ok) return { status: "network", days: [] };
  const data = await json<{ status: WeekResponse["status"]; days: CoachSuggestion[] }>(res);
  return data ? { status: data.status, days: Array.isArray(data.days) ? data.days : [] } : { status: "network", days: [] };
}

/** « Dis à Gin ce que tu veux travailler » (Premium) : l'axe, la compétence
 * et une phrase ; le programme reste calculé par l'app. */
export type BriefResponse =
  | { status: "ok"; focus: string; skill: string | null; summary: string }
  | { status: "medical"; message: string }
  | { status: "unavailable" | "quota" | "premium" | "network" | "error" | "consent" };

export async function requestProgramBrief(body: {
  lang: Lang;
  goal: string;
  possibleFocuses: string[];
  horse: { discipline: string | null; level: string | null; ageYears: number | null };
  riderLevel: string | null;
}): Promise<BriefResponse> {
  const res = await call("/brief", { method: "POST", body: JSON.stringify(body) });
  if (res === NO_CONSENT) return { status: "consent" };
  if (!res) return { status: "network" };
  if (res.status === 403) return { status: "premium" };
  if (res.status === 429) return { status: "quota" };
  if (!res.ok) return { status: "error" };
  return (await json<BriefResponse>(res)) ?? { status: "network" };
}
