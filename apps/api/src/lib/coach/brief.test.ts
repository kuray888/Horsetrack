import { describe, expect, it, vi } from "vitest";
import { runBrief, type CoachClient } from "@/lib/coach/engine";
import type { BriefRequest } from "@/lib/coach/schemas";
import { COACH_SYSTEM_PROMPT } from "@/lib/coach/prompts";

const usage = { input_tokens: 300, output_tokens: 80, cache_read_input_tokens: 3000, cache_creation_input_tokens: 0 };
function fakeClient(parsed_output: object | null): CoachClient & { calls: number } {
  const c = { calls: 0 } as CoachClient & { calls: number };
  c.messages = {
    parse: vi.fn(async () => {
      c.calls++;
      return { stop_reason: "end_turn", usage, parsed_output };
    }),
  } as unknown as CoachClient["messages"];
  return c;
}
const req: BriefRequest = {
  lang: "fr",
  goal: "Il se couche sur l'épaule gauche dans les courbes",
  possibleFocuses: ["flat", "outdoor", "groundwork"],
  horse: { discipline: "DRESSAGE", level: "CLUB", ageYears: 12 },
  riderLevel: "GALOP_1_4",
};

describe("« Dis à Gin ce que tu veux travailler »", () => {
  it("le prompt connaît la tâche et ses compétences", () => {
    expect(COACH_SYSTEM_PROMPT).toContain('Task "brief"');
    expect(COACH_SYSTEM_PROMPT).toContain("incurvation");
  });
  it("une réponse correcte devient l'axe, la compétence et la phrase", async () => {
    const r = await runBrief(fakeClient({ focus: "flat", skill: "incurvation", summary: "Six semaines sur l'incurvation, pour qu'il reste droit dans les courbes.", medical_concern: false }), req);
    expect(r.outcome).toBe("ok");
    expect(r.value).toEqual({ focus: "flat", skill: "incurvation", summary: "Six semaines sur l'incurvation, pour qu'il reste droit dans les courbes." });
    expect(r.costUsd).toBeGreaterThan(0);
  });
  it("un axe non permis est refusé ; une compétence d'un autre axe est ignorée", async () => {
    expect((await runBrief(fakeClient({ focus: "obstacles", skill: "abords", summary: "Un programme d'obstacles pour lui.", medical_concern: false }), req)).value).toBeNull();
    expect((await runBrief(fakeClient({ focus: "flat", skill: "abords", summary: "Un programme sur le plat pour lui.", medical_concern: false }), req)).value).toMatchObject({ focus: "flat", skill: null });
  });
  it("« aucune » compétence reste possible", async () => {
    const r = await runBrief(fakeClient({ focus: "outdoor", skill: "NONE", summary: "Un programme général en extérieur pour vous deux.", medical_concern: false }), req);
    expect(r.value).toMatchObject({ focus: "outdoor", skill: null });
  });
  it("un symptôme mène au vétérinaire sans appeler le modèle", async () => {
    const client = fakeClient(null);
    const r = await runBrief(client, { ...req, goal: "Il boite depuis hier, je veux le remettre au travail" });
    expect(r.outcome).toBe("medical");
    expect(client.calls).toBe(0);
    expect(r.value && "medical" in r.value).toBe(true);
  });
});
