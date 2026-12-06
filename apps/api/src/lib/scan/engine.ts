import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { COACH_MODEL } from "@/lib/coach/config";
import { estimateCostUsd, type CoachUsage } from "@/lib/coach/cost";
import { ScanOutput, type ScanDraft, type ScanRequest } from "./schemas";
import { toDraft } from "./validate";

/**
 * Lecture d'un document par le modèle (Claude Haiku 5.5, le même que le coach,
 * cf. coach/config.ts) — sans base ni HTTP, testée avec un faux client.
 * Sortie structurée, effort bas, revérifiée par validate.ts. Le modèle
 * recopie ce qui est écrit : aucun avis médical, aucune échéance déduite.
 */
export const SCAN_MAX_TOKENS = 1500;

export const SCAN_SYSTEM_PROMPT = `You read one photo of a document about a horse inside Horsetrack, an app riders use to look after their horse: a farrier or vet invoice, a prescription, a vaccination record, a livery or feed receipt.

The user message gives "today" (the date on the rider's phone) and "lang". Fill the JSON fields from what is written on the document only.
- Never invent anything. A field that is not clearly written is null.
- Dates as YYYY-MM-DD. A date written without a year is the most recent such date not after "today".
- care_type: the care the document is about (marechal = farrier/shoeing/trimming, veto = vet visit, vaccination, vermifuge = deworming, dentiste = equine dentist, osteo, masseur, traitement = a course of treatment), or null if it is not about care.
- amount_eur: the total amount paid, tax included, in euros; null if there is no amount or it is in another currency.
- expense_category: the matching category if there is an amount, else null.
- next_due_date: only a next date WRITTEN on the document (a vaccine booster date, "next shoeing on ..."). Never compute one.
- title: at most 5 words, in the language given by "lang".
- notes: useful written details copied as they are (product names, the dosage as written), at most 200 characters. You are not a vet: never add advice, a diagnosis or a dosage of your own.
- If the photo is not a readable document, kind is "unreadable" and every other field is null.`;

export type ScanClient = { messages: Pick<Anthropic["messages"], "parse"> };
export type ScanOutcome = "ok" | "refusal" | "error";
export type ScanResult = { draft: ScanDraft | null; outcome: ScanOutcome; usage: CoachUsage | null; costUsd: number; error: string | null };

export async function runScan(client: ScanClient, req: ScanRequest): Promise<ScanResult> {
  try {
    const response = await client.messages.parse({
      model: COACH_MODEL,
      max_tokens: SCAN_MAX_TOKENS,
      system: SCAN_SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "base64", media_type: req.mediaType, data: req.image } },
            { type: "text", text: JSON.stringify({ today: req.today, lang: req.lang }) },
          ],
        },
      ],
      output_config: { effort: "low", format: zodOutputFormat(ScanOutput) },
    });
    const usage = response.usage as CoachUsage;
    const costUsd = estimateCostUsd(usage);
    if (response.stop_reason === "refusal" || !response.parsed_output) {
      return { draft: null, outcome: "refusal", usage, costUsd, error: response.stop_reason ?? null };
    }
    return { draft: toDraft(response.parsed_output, req.today), outcome: "ok", usage, costUsd, error: null };
  } catch (e) {
    const code = e instanceof Anthropic.APIError ? `api_${e.status ?? "unknown"}` : e instanceof Error ? e.name : "unknown";
    return { draft: null, outcome: "error", usage: null, costUsd: 0, error: code };
  }
}
