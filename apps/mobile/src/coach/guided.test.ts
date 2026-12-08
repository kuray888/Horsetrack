import { describe, expect, it } from "vitest";
import { exercisesFromNotes, guidedSteps, stepSeconds } from "./guided";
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
