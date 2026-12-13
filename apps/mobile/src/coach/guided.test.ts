import { describe, expect, it } from "vitest";
import { exercisesFromNotes, guidedSteps, instructionPoints, sessionOverview, stepSeconds, titleSegments } from "./guided";
import { exerciseById } from "./exerciseLibrary";

describe("séance guidée : étapes tirées des exercices de la séance", () => {
  it("retrouve les exercices dans les notes écrites par le coach", () => {
    const a = exerciseById("DRESSAGE_BASICS.0.0")!;
    const b = exerciseById("DRESSAGE_BASICS.0.1")!;
    const notes = `Proposée par le coach : bla\n• ${a.title.replace(/\*\*/g, "")}\n• ${b.title.replace(/\*\*/g, "")}`;
    expect(exercisesFromNotes(notes)).toEqual([a.id, b.id]);
  });

  it("notes libres ou vides : aucune séance guidée", () => {
    expect(exercisesFromNotes("Super séance, il était en forme")).toEqual([]);
    expect(exercisesFromNotes("")).toEqual([]);
  });

  it("durée d'une étape : les minutes écrites dans le titre, sinon selon la phase", () => {
    expect(stepSeconds("8 min pas (dont 3 rênes longues) + 7 min trot, 2 mains", "ECHAUFFEMENT")).toBe(15 * 60);
    expect(stepSeconds("5 min pas, rênes longues", "RETOUR_AU_CALME")).toBe(5 * 60);
    expect(stepSeconds("10 transitions trot-galop-trot", "CORPS_DE_SEANCE")).toBe(10 * 60);
    expect(stepSeconds("3 voltes de 15 m par main", "CORPS_DE_SEANCE")).toBe(10 * 60);
  });

  it("une étape par exercice, dans l'ordre, avec sa durée", () => {
    const steps = guidedSteps(["DRESSAGE_BASICS.0.0", "INCONNU.9.9", "DRESSAGE_BASICS.0.1"]);
    expect(steps).toHaveLength(2);
    expect(steps[0].seconds).toBeGreaterThan(0);
  });
});

describe("séance plus facile à suivre (2026-12-11)", () => {
  it("« 8 min pas + 7 min trot » : deux temps, avec leur nom, pour dire quand changer", () => {
    expect(titleSegments("8 min pas (dont 3 rênes longues) + 7 min trot, 2 mains")).toEqual([
      { seconds: 8 * 60, label: "pas" },
      { seconds: 7 * 60, label: "trot" },
    ]);
  });
  it("un seul temps ou aucune minute : pas de changement à annoncer", () => {
    expect(titleSegments("5 min pas, rênes longues")).toEqual([]);
    expect(titleSegments("10 transitions trot-galop-trot, lignes de 20 m")).toEqual([]);
  });
  it("une étape sans minutes écrites est une durée estimée, dite comme telle", () => {
    const [a, b] = guidedSteps(["DRESSAGE_BASICS.0.0", "DRESSAGE_BASICS.0.1"]);
    expect(a.estimated).toBe(false);
    expect(b.estimated).toBe(true);
  });
  it("la description en points courts, quatre au plus, sans perdre de texte utile", () => {
    const pts = instructionPoints("Réalise 10 transitions nettes. Choisis l'endroit avant de partir, plutôt qu'au hasard. Pense à ta position. Garde le contact. Respire.");
    expect(pts).toEqual(["Réalise 10 transitions nettes.", "Choisis l'endroit avant de partir, plutôt qu'au hasard.", "Pense à ta position.", "Garde le contact. Respire."]);
    expect(instructionPoints("Une seule phrase.")).toEqual(["Une seule phrase."]);
  });
  it("l'aperçu : durée totale, nombre d'exercices, matériel sans doublon", () => {
    const o = sessionOverview(guidedSteps(["DRESSAGE_BASICS.0.0", "DRESSAGE_BASICS.0.1", "DRESSAGE_BASICS.0.3"]));
    expect(o.count).toBe(3);
    expect(o.minutes).toBeGreaterThan(0);
    expect(new Set(o.equipment).size).toBe(o.equipment.length);
    // Dressage : « Aucun matériel particulier » n'est pas à prévoir.
    expect(o.equipment).toEqual([]);
  });
  it("le matériel à prévoir s'affiche sans les ** de mise en valeur", () => {
    const o = sessionOverview(guidedSteps(["OBSTACLE.0.0"]));
    expect(o.equipment.length).toBeGreaterThan(0);
    for (const e of o.equipment) expect(e).not.toContain("*");
  });
});

describe("la séance guidée respecte la limite du jour", () => {
  it("resserre sans jamais allonger", async () => {
    const { fitStepsToLimit, guidedSteps } = await import("@/coach/guided");
    const mk = (seconds: number, phase: "ECHAUFFEMENT" | "CORPS_DE_SEANCE" | "RETOUR_AU_CALME") =>
      ({ id: phase + seconds, phase, title: "t", description: "", seconds, figure: null, estimated: false, segments: [], equipment: [] }) as never;
    const steps = [mk(600, "ECHAUFFEMENT"), mk(600, "CORPS_DE_SEANCE"), mk(600, "CORPS_DE_SEANCE"), mk(300, "RETOUR_AU_CALME")];
    const total = (l: { seconds: number }[]) => l.reduce((n, s) => n + s.seconds, 0);
    expect(total(steps)).toBe(2100);
    const fit = fitStepsToLimit(steps, 20);
    expect(total(fit)).toBeLessThanOrEqual(20 * 60 + 60);
    expect(fit.every((s) => s.seconds >= 120 && s.estimated)).toBe(true);
    // Assez court déjà, ou aucune limite : rien ne change.
    expect(fitStepsToLimit(steps, 60)).toBe(steps);
    expect(fitStepsToLimit(steps, null)).toBe(steps);
    expect(guidedSteps([], 20)).toEqual([]);
  });

  it("de vrais exercices : jamais plus que la limite (marge d'un arrondi)", async () => {
    const { guidedSteps } = await import("@/coach/guided");
    const { composeExercises } = await import("@/coach/suggestion");
    for (const type of ["DRESSAGE_BASICS", "OBSTACLE", "SORTIE_EXTERIEURE", "TRAVAIL_A_PIED"] as const) {
      const exIds = composeExercises(type, 0, 0);
      for (const limit of [20, 30, 40]) {
        const total = guidedSteps(exIds, limit).reduce((n, s) => n + s.seconds, 0);
        expect(total, `${type} ${limit}`).toBeLessThanOrEqual(limit * 60 + 90);
      }
    }
  });
});

describe("séance resserrée : les minutes écrites suivent le minuteur", () => {
  // Vu sur simulateur le 13/12 (« Je n'ai que 20 min ») : « 10 min pas rênes
  // longues… » annoncé « environ 6 min ».
  it("le titre ne dit plus 10 min quand l'étape en dure 6", () => {
    const steps = guidedSteps(["DRESSAGE_BASICS.3.0", "DRESSAGE_BASICS.1.1", "DRESSAGE_BASICS.2.2", "DRESSAGE_BASICS.4.3"], 20);
    for (const s of steps) {
      const written = [...s.title.matchAll(/(\d+)\s*min\b/g)].reduce((n, m) => n + Number(m[1]), 0);
      if (written > 0) expect(Math.abs(written * 60 - s.seconds)).toBeLessThanOrEqual(60);
    }
  });
  it("sans resserrer, le titre reste celui de la bibliothèque", () => {
    const [s] = guidedSteps(["DRESSAGE_BASICS.3.0"]);
    expect(s.title).toMatch(/^10 min/);
  });
});
