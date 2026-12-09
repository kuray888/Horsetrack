import { describe, expect, it } from "vitest";
import { ARENA, FIGURES, figureFor } from "./arenaFigures";
import { libraryExercises } from "./exerciseLibrary";

const ex = (type: Parameters<typeof figureFor>[0]["type"], title: string) => figureFor({ type, title });

describe("figure de carrière d'un exercice (1.4.0)", () => {
  it("reconnaît les figures écrites dans le titre", () => {
    expect(ex("DRESSAGE_BASICS", "Serpentine à 4 boucles au trot, cadence stable")).toBe("serpentine");
    expect(ex("ASSOUPLISSEMENT", "Huit de chiffre au trot, 2 voltes de 15 m reliées")).toBe("eight");
    expect(ex("ASSOUPLISSEMENT", "Trot sur un 8 de chiffre, changement d'incurvation au centre")).toBe("eight");
    expect(ex("DRESSAGE_BASICS", "3 voltes de 15 m par main, recherche d'incurvation")).toBe("circle");
    expect(ex("DRESSAGE_BASICS", "Spirale resserrée puis élargie × 4 par main")).toBe("circle");
    expect(ex("DRESSAGE_BASICS", "Cession à la jambe sur la diagonale, au pas puis au trot")).toBe("diagonal");
    expect(ex("BARRES_AU_SOL", "Ligne de 4 barres, distances variées × 5 passages")).toBe("poles");
    expect(ex("TRAVAIL_A_PIED", "10 min longe ou liberté, 2 allures")).toBe("lunge");
  });

  it("le travail en carrière sans figure précise suit la piste", () => {
    expect(ex("DRESSAGE_BASICS", "8 min pas (dont 3 rênes longues) + 7 min trot, 2 mains")).toBe("track");
    expect(ex("DRESSAGE_BASICS", "Variations de cadence au trot sur le grand côté")).toBe("track");
  });

  it("rien à dessiner en extérieur, à pied, en récupération, ou pour un exercice sans déplacement", () => {
    expect(ex("SORTIE_EXTERIEURE", "20 min trot enlevé, terrain plat, diagonales alternées")).toBeNull();
    expect(ex("TRAVAIL_A_PIED", "10 min pansage + observation")).toBeNull();
    expect(ex("RECUPERATION", "10 min marche en main")).toBeNull();
    expect(ex("ASSOUPLISSEMENT", "Reculer 3×5 pas + 30 sec d'immobilité")).toBeNull();
    expect(ex("DRESSAGE_BASICS", "5 min étirements encolure basse")).toBeNull();
    expect(ex("RENFORCEMENT", "6 montées de côte douce si terrain dispo")).toBeNull();
  });

  it("chaque figure tient dans la carrière dessinée et a une longueur de tracé", () => {
    for (const f of Object.values(FIGURES)) {
      expect(f.length).toBeGreaterThan(100);
      const numbers = f.path.match(/-?\d+(\.\d+)?/g)!.map(Number);
      for (const n of numbers) expect(n).toBeLessThanOrEqual(ARENA.width);
    }
  });

  it("une bonne partie de la bibliothèque a une figure", () => {
    const all = libraryExercises();
    const drawn = all.filter((e) => figureFor(e)).length;
    expect(drawn / all.length).toBeGreaterThan(0.3);
  });
});
