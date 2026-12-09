import { describe, expect, it } from "vitest";
import { formatWhen, greeting, todayDateLine, todayEmptyHint, weeklyRecapMessage } from "@/today/todayFormat";

describe("textes de l'Accueil", () => {
  const now = new Date(2026, 9, 28, 10, 0); // mercredi 28 octobre

  it("dit quand tombe un événement", () => {
    expect(formatWhen(new Date(2026, 9, 28), "18:00", now)).toBe("Aujourd'hui · 18:00");
    expect(formatWhen(new Date(2026, 9, 29), undefined, now)).toBe("Demain");
    expect(formatWhen(new Date(2026, 10, 4), "9:30", now)).toBe("Mer. 4 nov. · 9:30");
  });

  it("salue selon l'heure", () => {
    expect(greeting(new Date(2026, 9, 28, 8))).toBe("Bonjour");
    expect(greeting(new Date(2026, 9, 28, 14))).toBe("Bon après-midi");
    expect(greeting(new Date(2026, 9, 28, 20))).toBe("Bonsoir");
    // Avec le prénom (Profil > Réglages), sans espace en trop.
    expect(greeting(new Date(2026, 9, 28, 20), " Anis ")).toBe("Bonsoir Anis");
    expect(greeting(new Date(2026, 9, 28, 8), "")).toBe("Bonjour");
  });

  it("résume la semaine", () => {
    expect(weeklyRecapMessage(0, 0)).toBe("Aucune séance planifiée cette semaine.");
    expect(weeklyRecapMessage(0, 3)).toBe("La semaine commence — à toi de planifier la première séance !");
    expect(weeklyRecapMessage(1, 3)).toBe("1/3 séances faites cette semaine. Encore 2 pour finir en beauté.");
    expect(weeklyRecapMessage(3, 3)).toBe("Semaine parfaite ! Les 3 séances planifiées sont faites.");
  });
});

describe("todayDateLine", () => {
  it("jour et mois en toutes lettres, majuscule en tête", () => {
    expect(todayDateLine(new Date(2026, 10, 30))).toBe("Lundi 30 novembre");
  });
});

describe("todayEmptyHint (carte « Aujourd'hui » vide, une ligne au plus)", () => {
  it("des points à surveiller : on le dit, sans ajouter l'échéance", () => {
    expect(todayEmptyHint(2, { when: "Demain", title: "Maréchal" })).toBe("2 points à surveiller plus bas.");
    expect(todayEmptyHint(1, null)).toBe("1 point à surveiller plus bas.");
  });

  it("sinon la prochaine échéance", () => {
    expect(todayEmptyHint(0, { when: "Demain", title: "Maréchal" })).toBe("Prochaine échéance demain : Maréchal.");
  });

  it("rien du tout : pas de phrase, le bouton suffit", () => {
    expect(todayEmptyHint(0, null)).toBeNull();
  });
});
