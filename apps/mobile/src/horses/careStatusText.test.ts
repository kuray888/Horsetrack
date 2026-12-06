import { describe, expect, it, vi } from "vitest";

vi.mock("@/i18n", () => ({
  LANG: "fr",
  t: (s: string, v: Record<string, unknown> = {}) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k])),
}));

import { careStatusLine } from "./careStatusText";

const D = new Date(2027, 0, 12);

describe("textes du carnet « à jour »", () => {
  it("dit l'état et la date utile, sans jamais « en retard »", () => {
    const lines = [
      careStatusLine({ type: "marechal", state: "planned", date: D, lastDate: null }),
      careStatusLine({ type: "vaccination", state: "up_to_date", date: D, lastDate: null }),
      careStatusLine({ type: "vermifuge", state: "overdue", date: D, lastDate: null }),
      careStatusLine({ type: "dentiste", state: "recorded", date: null, lastDate: D }),
      careStatusLine({ type: "dentiste", state: "none", date: null, lastDate: null }),
    ];
    expect(lines.map((l) => l.detail)).toEqual([
      "Prévu le 12 jan. 2027",
      "À jour · prochain le 12 jan. 2027",
      "Échéance du 12 jan. 2027 à reprogrammer",
      "Dernier le 12 jan. 2027",
      "Pas encore noté",
    ]);
    expect(lines.map((l) => l.action)).toEqual([null, null, "Prévoir", "Prévoir", "Ajouter"]);
    expect(lines.map((l) => l.detail).join(" ")).not.toMatch(/retard/i);
  });
});
