import { describe, expect, it } from "vitest";
import { horsesAfterLeaving } from "./leaveShared";

const own = (id: string, isPrimary = false) => ({ id, isPrimary, sharedRole: null });
const shared = (id: string) => ({ id, isPrimary: false, sharedRole: "RIDER" as const });

describe("horsesAfterLeaving", () => {
  it("retire un cheval partagé et garde les autres", () => {
    const r = horsesAfterLeaving([own("a", true), shared("s"), shared("t")], "s", "a");
    expect(r?.horses.map((h) => h.id)).toEqual(["a", "t"]);
    expect(r?.selectedId).toBe("a");
  });

  it("refuse de retirer un cheval possédé (ce serait une suppression)", () => {
    expect(horsesAfterLeaving([own("a", true), own("b")], "b", "a")).toBeNull();
  });

  it("ignore un cheval inconnu", () => {
    expect(horsesAfterLeaving([own("a", true)], "zzz", "a")).toBeNull();
  });

  it("si le cheval quitté était sélectionné, passe au cheval principal", () => {
    const r = horsesAfterLeaving([own("a"), own("b", true), shared("s")], "s", "s");
    expect(r?.selectedId).toBe("b");
  });

  it("sans cheval possédé, retombe sur un autre cheval partagé, puis sur rien", () => {
    expect(horsesAfterLeaving([shared("s"), shared("t")], "s", "s")?.selectedId).toBe("t");
    expect(horsesAfterLeaving([shared("s")], "s", "s")?.selectedId).toBeNull();
  });
});
