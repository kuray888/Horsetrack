import { describe, expect, it } from "vitest";
import { sourceLabels } from "./sources";

describe("sources citées par le coach", () => {
  it("nomme les sources connues, sans doublon", () => {
    expect(sourceLabels(["ffe_galops", "ifce", "ffe_galops"])).toEqual([
      "FFE, manuels officiels de préparation aux Galops",
      "IFCE, Institut français du cheval et de l'équitation",
    ]);
  });
  it("ignore l'inconnu et les réponses d'un ancien serveur", () => {
    expect(sourceLabels(["wikipedia", 3])).toEqual([]);
    expect(sourceLabels(undefined)).toEqual([]);
  });
});
