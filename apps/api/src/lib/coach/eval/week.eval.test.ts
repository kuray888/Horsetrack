import Anthropic from "@anthropic-ai/sdk";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runWeek } from "@/lib/coach/engine";
import { weekRequest } from "@/lib/coach/fixtures";

/**
 * Semaine du coach jouée contre le vrai modèle (payant, moins d'un centime).
 * À la main seulement : COACH_EVAL=1 npx vitest run src/lib/coach/eval/week
 * Vérifie que la réponse respecte le schéma et que chaque jour passe la
 * revérification du serveur (sinon il retomberait sur le code).
 */
function loadLocalEnv() {
  if (process.env.ANTHROPIC_API_KEY) return;
  try {
    for (const line of readFileSync(path.join(__dirname, "../../../../.env.local"), "utf8").split("\n")) {
      const m = /^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/.exec(line);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  } catch {
    // Pas de fichier : la clé doit venir de l'environnement.
  }
}

const run = process.env.COACH_EVAL === "1" ? describe : describe.skip;

run("semaine du coach contre Claude Haiku 5.5", () => {
  it("compose une semaine dont chaque jour respecte ses contraintes", async () => {
    loadLocalEnv();
    const base = weekRequest();
    const exercises = [
      ...base.allowedExercises,
      { id: "ASSOUPLISSEMENT.0.1", type: "ASSOUPLISSEMENT" as const, phase: "CORPS_DE_SEANCE" as const, title: "Serpentine" },
      { id: "ASSOUPLISSEMENT.0.3", type: "ASSOUPLISSEMENT" as const, phase: "RETOUR_AU_CALME" as const, title: "Pas rênes longues" },
    ];
    const req = weekRequest({
      allowedExercises: exercises,
      days: ["2026-10-26", "2026-10-28", "2026-10-30", "2026-11-01"].map((date) => ({
        targetDate: date,
        constraints: base.days[0].constraints,
        fallback: { ...base.days[0].fallback, targetDate: date },
      })),
      facts: { ...base.facts, competitions: [{ inDays: 5, days: 1, level: null }] },
    });
    const r = await runWeek(new Anthropic(), req);
    console.log(JSON.stringify({ outcome: r.outcome, errors: r.errors, costUsd: r.costUsd, days: r.value.map((d) => [d.targetDate, d.sessionType, d.source, d.reason]) }, null, 1));
    expect(r.outcome).not.toBe("error");
    expect(r.value.filter((d) => d.source === "ai").length).toBeGreaterThanOrEqual(3);
  }, 120_000);
});
