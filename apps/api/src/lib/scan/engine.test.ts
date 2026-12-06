import { describe, expect, it, vi } from "vitest";
import { runScan, type ScanClient } from "./engine";

const usage = { input_tokens: 1800, output_tokens: 120, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 };
const req = { image: "A".repeat(200), mediaType: "image/jpeg" as const, lang: "fr" as const, today: "2026-12-04" };

function fake(response: object | Error): ScanClient & { calls: Record<string, unknown>[] } {
  const calls: Record<string, unknown>[] = [];
  const parse = vi.fn(async (p: Record<string, unknown>) => {
    calls.push(p);
    if (response instanceof Error) throw response;
    return response;
  });
  return { messages: { parse } as unknown as ScanClient["messages"], calls };
}

describe("scan d'un document", () => {
  it("envoie la photo à Haiku 5.5, effort bas, sortie structurée, et renvoie un brouillon vérifié", async () => {
    const client = fake({
      stop_reason: "end_turn",
      usage,
      parsed_output: {
        kind: "invoice",
        date: "2026-11-28",
        care_type: "marechal",
        professional: "Maréchalerie Dupont",
        amount_eur: 95,
        expense_category: "marechal",
        next_due_date: null,
        title: "Ferrure 4 pieds",
        notes: null,
      },
    });
    const r = await runScan(client, req);
    expect(client.calls[0]).toMatchObject({ model: "claude-haiku-5-5", output_config: { effort: "low" } });
    const content = (client.calls[0].messages as { content: { type: string }[] }[])[0].content;
    expect(content.map((c) => c.type)).toEqual(["image", "text"]);
    expect(r.outcome).toBe("ok");
    expect(r.draft).toMatchObject({ careType: "marechal", amountEur: 95, date: "2026-11-28" });
    expect(r.costUsd).toBeGreaterThan(0);
  });

  it("un refus ne renvoie aucun brouillon", async () => {
    const r = await runScan(fake({ stop_reason: "refusal", usage, parsed_output: null }), req);
    expect(r).toMatchObject({ outcome: "refusal", draft: null });
  });

  it("une erreur réseau ne casse rien", async () => {
    const r = await runScan(fake(new Error("boom")), req);
    expect(r).toMatchObject({ outcome: "error", draft: null, costUsd: 0 });
  });
});
