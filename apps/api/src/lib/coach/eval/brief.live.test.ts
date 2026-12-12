import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { runBrief } from "@/lib/coach/engine";
import type { BriefRequest } from "@/lib/coach/schemas";

/** Essai réel de la tâche « brief » (payant, quelques dixièmes de centime) : COACH_EVAL=1. */
const live = process.env.COACH_EVAL === "1" ? describe : describe.skip;
const base = { possibleFocuses: ["flat", "obstacles", "outdoor", "groundwork"] as BriefRequest["possibleFocuses"], horse: { discipline: "SHOW_JUMPING", level: "CLUB", ageYears: 10 }, riderLevel: "GALOP_1_4" };
const cases: { req: BriefRequest; focus: string[]; skill: (string | null)[] }[] = [
  { req: { ...base, lang: "fr", goal: "Il se couche sur l'épaule gauche dans les courbes" }, focus: ["flat"], skill: ["incurvation"] },
  { req: { ...base, lang: "fr", goal: "On prépare un Club 2 en avril, il arrive mal sur ses obstacles" }, focus: ["obstacles"], skill: ["abords"] },
  { req: { ...base, lang: "en", goal: "He spooks at everything when we hack out" }, focus: ["outdoor", "groundwork"], skill: ["confiance"] },
  { req: { ...base, lang: "fr", possibleFocuses: ["flat", "outdoor", "groundwork"], goal: "Je veux qu'il saute mieux" }, focus: ["flat", "outdoor", "groundwork"], skill: [null, "transitions", "impulsion", "galop", "equilibre", "condition", "confiance", "respect", "incurvation"] },
];

live("tâche « brief » en réel", () => {
  for (const c of cases)
    it(c.req.goal, async () => {
      const r = await runBrief(new Anthropic(), c.req);
      console.log(JSON.stringify({ goal: c.req.goal, outcome: r.outcome, value: r.value, cost: r.costUsd, errors: r.errors }));
      expect(r.outcome).toBe("ok");
      const v = r.value as { focus: string; skill: string | null; summary: string };
      expect(c.focus).toContain(v.focus);
      expect(c.skill).toContain(v.skill);
      if (c.req.lang === "en") expect(v.summary).not.toMatch(/\b(le|la|les|avec|pour)\b/);
    }, 60_000);
});
