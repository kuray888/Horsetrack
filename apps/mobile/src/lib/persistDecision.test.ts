import { describe, expect, it } from "vitest";
import { persistDecision, type PersistState } from "./persistDecision";

describe("réécriture d'un store sur le disque", () => {
  it("pas à l'arrivée de l'état lu, puis à chaque vrai changement seulement", () => {
    const loaded = [1, 2];
    let s: PersistState<number[]> = { primed: false, last: undefined };
    let r = persistDecision(s, loaded);
    expect(r.write).toBe(false);
    s = r.next;
    r = persistDecision(s, loaded);
    expect(r.write).toBe(false);
    const changed = [...loaded, 3];
    r = persistDecision(r.next, changed);
    expect(r.write).toBe(true);
    expect(persistDecision(r.next, changed).write).toBe(false);
  });
});
