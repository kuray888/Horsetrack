import { describe, expect, it } from "vitest";
import { questionIntent } from "./questionIntent";

const NOW = new Date(2026, 11, 10, 15, 0); // 10 décembre 2026
const iso = (d: Date | null | undefined) =>
  d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` : null;

describe("questionIntent", () => {
  it("reconnaît un concours avec sa date écrite en toutes lettres", () => {
    const r = questionIntent("Prépare-moi un programme, j'ai un concours le 18 décembre", NOW);
    expect(r?.kind).toBe("competition");
    expect(iso(r?.kind === "competition" ? r.date : null)).toBe("2026-12-18");
  });

  it("passe à l'année suivante quand la date est déjà passée", () => {
    const r = questionIntent("Concours le 3 mars, comment le préparer ?", NOW);
    expect(iso(r?.kind === "competition" ? r.date : null)).toBe("2027-03-03");
  });

  it("lit les dates en chiffres et dans les autres langues", () => {
    const cases: [string, string][] = [
      ["concours le 18/12", "2026-12-18"],
      ["I have a competition on December 18th", "2026-12-18"],
      ["Turnier am 18. Dezember", "2026-12-18"],
      ["tengo un concurso el 18 de diciembre", "2026-12-18"],
      ["gara il 18 gennaio", "2027-01-18"],
      ["wedstrijd op 18 januari", "2027-01-18"],
      ["zawody 18 grudnia", "2026-12-18"],
      ["tävling 18 januari", "2027-01-18"],
      ["concurso dia 18 de dezembro", "2026-12-18"],
    ];
    for (const [q, want] of cases) {
      const r = questionIntent(q, NOW);
      expect(r?.kind, q).toBe("competition");
      expect(iso(r?.kind === "competition" ? r.date : null), q).toBe(want);
    }
  });

  it("concours sans date : pas de date inventée", () => {
    const r = questionIntent("Comment préparer mon premier concours ?", NOW);
    expect(r).toEqual({ kind: "competition", date: null });
  });

  it("ne prend pas une hauteur d'obstacle ou une fréquence pour une date", () => {
    expect(questionIntent("Je prépare un concours en 1.10", NOW)).toEqual({ kind: "competition", date: null });
    expect(questionIntent("Je fais 2-3 séances par semaine avant mon concours", NOW)).toEqual({ kind: "competition", date: null });
  });

  it("lit la vraie date même après une hauteur d'obstacle", () => {
    const r = questionIntent("Concours 1.20 m le 18/12, comment me préparer ?", NOW);
    expect(iso(r?.kind === "competition" ? r.date : null)).toBe("2026-12-18");
  });

  it("une date avec points ou tirets reste lue quand elle est annoncée", () => {
    const cases: [string, string][] = [
      ["concours le 18.12", "2026-12-18"],
      ["Turnier am 18.12.", "2026-12-18"],
      ["competition on 18-12-2026", "2026-12-18"],
    ];
    for (const [q, want] of cases) {
      const r = questionIntent(q, NOW);
      expect(iso(r?.kind === "competition" ? r.date : null), q).toBe(want);
    }
  });

  it("ignore une date au-delà d'un an ou impossible", () => {
    expect(questionIntent("concours le 31/02", NOW)).toEqual({ kind: "competition", date: null });
    expect(questionIntent("concours le 18/12/2028", NOW)).toEqual({ kind: "competition", date: null });
  });

  it("reconnaît un arrêt ou une reprise", () => {
    expect(questionIntent("Mon cheval s'arrête depuis 3 semaines, comment reprendre ?", NOW)).toEqual({ kind: "pause" });
    expect(questionIntent("How do I bring my horse back to work after time off?", NOW)).toEqual({ kind: "pause" });
    expect(questionIntent("Wie baue ich nach einer Pause wieder auf?", NOW)).toEqual({ kind: "pause" });
  });

  it("le concours l'emporte sur la reprise", () => {
    expect(questionIntent("Il reprend le travail, concours le 18 décembre", NOW)?.kind).toBe("competition");
  });

  it("rien pour une question sans rapport", () => {
    expect(questionIntent("Combien j'ai dépensé en maréchal cette année ?", NOW)).toBeNull();
    expect(questionIntent("Quel exercice pour l'incurvation ?", NOW)).toBeNull();
  });
});
