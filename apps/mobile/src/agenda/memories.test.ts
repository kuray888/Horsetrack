import { describe, expect, it } from "vitest";
import { pickMemory, type MemoryEntry } from "./memories";

const now = new Date(2026, 11, 10, 9);
const entry = (id: string, date: Date, photo = false, horseId = "h1"): MemoryEntry => ({ id, horseId, date, photoUri: photo ? `file://${id}.jpg` : null, notes: "" });
const base = { horses: [{ id: "h1", shared: false }, { id: "h2", shared: true }], cutoff: null, dismissed: new Set<string>(), now };

describe("pickMemory", () => {
  it("il y a un an, jour pour jour, et encore 2 jours après", () => {
    const journal = [entry("a", new Date(2025, 11, 10, 18))];
    expect(pickMemory({ ...base, journal })).toMatchObject({ entry: { id: "a" }, years: 1 });
    expect(pickMemory({ ...base, journal, now: new Date(2026, 11, 12, 9) })?.entry.id).toBe("a");
    expect(pickMemory({ ...base, journal, now: new Date(2026, 11, 13, 9) })).toBeNull();
    expect(pickMemory({ ...base, journal, now: new Date(2026, 11, 9, 9) })).toBeNull();
  });

  it("un an passe avant deux, puis la photo", () => {
    const journal = [entry("a", new Date(2025, 11, 10)), entry("b", new Date(2025, 11, 9), true), entry("c", new Date(2024, 11, 10), true)];
    expect(pickMemory({ ...base, journal })).toMatchObject({ entry: { id: "b" }, years: 1 });
    expect(pickMemory({ ...base, journal: [journal[2]] })).toMatchObject({ entry: { id: "c" }, years: 2 });
  });

  it("il y a un mois, seulement avec une photo", () => {
    expect(pickMemory({ ...base, journal: [entry("m", new Date(2026, 10, 10))] })).toBeNull();
    expect(pickMemory({ ...base, journal: [entry("m", new Date(2026, 10, 10), true)] })).toMatchObject({ years: 0, months: 1 });
  });

  it("respecte le gratuit resserré (sauf cheval partagé), les fermés et les chevaux inconnus", () => {
    const cutoff = new Date(2026, 8, 11);
    const old = entry("a", new Date(2025, 11, 10));
    expect(pickMemory({ ...base, cutoff, journal: [old] })).toBeNull();
    expect(pickMemory({ ...base, cutoff, journal: [{ ...old, horseId: "h2" }] })?.entry.id).toBe("a");
    expect(pickMemory({ ...base, dismissed: new Set(["a"]), journal: [old] })).toBeNull();
    expect(pickMemory({ ...base, journal: [{ ...old, horseId: "h9" }] })).toBeNull();
  });

  it("29 février : l'anniversaire tombe le 28", () => {
    expect(pickMemory({ ...base, journal: [entry("f", new Date(2024, 1, 28))], now: new Date(2025, 1, 28, 9) })?.entry.id).toBe("f");
    expect(pickMemory({ ...base, journal: [entry("f", new Date(2024, 1, 29))], now: new Date(2025, 2, 1, 9) })?.entry.id).toBe("f");
  });
});
