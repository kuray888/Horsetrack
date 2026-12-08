import { describe, expect, it, vi } from "vitest";
import { runWeek, type CoachClient } from "@/lib/coach/engine";
import { weekRequest } from "@/lib/coach/fixtures";
import { weekRequestSchema } from "@/lib/coach/schemas";

const usage = { input_tokens: 2400, output_tokens: 400, cache_read_input_tokens: 2000, cache_creation_input_tokens: 0 };

function fakeClient(response: object | Error): CoachClient {
  const parse = vi.fn(async () => {
    if (response instanceof Error) throw response;
    return response;
  });
  return { messages: { parse } as unknown as CoachClient["messages"] };
}

const good = (date: string) => ({
  date,
  rest: false,
  session_type: "DRESSAGE_BASICS",
  exercise_ids: ["DRESSAGE_BASICS.0.0", "DRESSAGE_BASICS.0.1", "DRESSAGE_BASICS.0.3"],
  duration_min: 40,
  intensity: "MEDIUM",
  reason: "Mercredi, une séance de bases ; vendredi plus léger avant le week-end.",
});

describe("semaine du coach (Claude, une fois par cheval et par semaine)", () => {
  it("la requête type est valide", () => {
    expect(weekRequestSchema.safeParse(weekRequest()).success).toBe(true);
  });

  it("chaque jour est revérifié contre SES contraintes : un jour hors règles retombe sur le code", async () => {
    const r = await runWeek(
      fakeClient({
        stop_reason: "end_turn",
        usage,
        parsed_output: { days: [good("2026-10-28"), { ...good("2026-10-30"), session_type: "OBSTACLE", intensity: "HIGH" }] },
      }),
      weekRequest()
    );
    expect(r.value.map((d) => d.source)).toEqual(["ai", "code"]);
    expect(r.outcome).toBe("fallback");
    expect(r.costUsd).toBeGreaterThan(0);
  });

  it("toute la semaine conforme : tout vient du coach, dans l'ordre des jours", async () => {
    const r = await runWeek(
      fakeClient({ stop_reason: "end_turn", usage, parsed_output: { days: [good("2026-10-30"), good("2026-10-28")] } }),
      weekRequest()
    );
    expect(r.outcome).toBe("ok");
    expect(r.value.map((d) => d.targetDate)).toEqual(["2026-10-28", "2026-10-30"]);
    expect(r.value.every((d) => d.source === "ai")).toBe(true);
  });

  it("jour manquant, refus ou erreur : le plan du code, jamais rien", async () => {
    const missing = await runWeek(fakeClient({ stop_reason: "end_turn", usage, parsed_output: { days: [good("2026-10-28")] } }), weekRequest());
    expect(missing.value.map((d) => d.source)).toEqual(["ai", "code"]);
    const refused = await runWeek(fakeClient({ stop_reason: "refusal", usage, parsed_output: null }), weekRequest());
    expect(refused.value.every((d) => d.source === "code")).toBe(true);
    const failed = await runWeek(fakeClient(new Error("boom")), weekRequest());
    expect(failed.outcome).toBe("error");
    expect(failed.value).toHaveLength(2);
  });

  it("un jour au repos imposé reste au repos", async () => {
    const req = weekRequest();
    req.days[1] = { ...req.days[1], constraints: { ...req.days[1].constraints, restRequired: true, allowedTypes: [] } };
    const r = await runWeek(fakeClient({ stop_reason: "end_turn", usage, parsed_output: { days: [good("2026-10-28"), good("2026-10-30")] } }), req);
    expect(r.value[1].source).toBe("code");
  });
});
