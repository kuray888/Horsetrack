import { describe, expect, it } from "vitest";
import { orderByUsage, withPick } from "./quickAddOrder";

const RECORD = ["seance", "soin", "depense", "journal"] as const;

describe("orderByUsage (« + » trié selon l'usage)", () => {
  it("sans usage : l'ordre d'origine", () => {
    expect(orderByUsage(RECORD, {})).toEqual([...RECORD]);
  });

  it("une petite avance ne bouge rien : les places restent stables sous le doigt", () => {
    expect(orderByUsage(RECORD, { journal: 2, seance: 0 })).toEqual([...RECORD]);
  });

  it("une nette avance (3 choix de plus) remonte l'option", () => {
    expect(orderByUsage(RECORD, { journal: 6, depense: 3, seance: 1 })).toEqual(["journal", "depense", "seance", "soin"]);
  });

  it("les égalités gardent l'ordre d'origine", () => {
    expect(orderByUsage(RECORD, { soin: 4, journal: 5 })).toEqual(["soin", "journal", "seance", "depense"]);
  });
});

describe("withPick", () => {
  it("compte un choix sans toucher aux autres", () => {
    expect(withPick({ soin: 2 }, "soin")).toEqual({ soin: 3 });
    expect(withPick({}, "journal")).toEqual({ journal: 1 });
  });
});
