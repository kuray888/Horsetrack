import { describe, expect, it } from "vitest";
import { nextBlock } from "./nextBlock";
import type { ProgramBlock } from "./programHistory";
import type { CoachSessionInput } from "@/coach/facts";

const NOW = new Date(2026, 11, 14, 10);
const day = (ago: number) => new Date(2026, 11, 14 - ago);
const done = (activityType: CoachSessionInput["activityType"], ago: number): CoachSessionInput => ({ date: day(ago), activityType, durationMinutes: 40, intensity: "medium", completed: true });
const lastBlock = (over: Partial<ProgramBlock> = {}): ProgramBlock => ({ id: "b", horseId: "h1", kind: "focus", focus: "flat", startedAt: "2026-10-05", weeks: 6, exerciseIds: [], ...over });
const many = (activity: CoachSessionInput["activityType"], n: number, from = 1) => Array.from({ length: n }, (_, i) => done(activity, from + i * 2));

describe("le prochain bloc, d'après ce qui a été fait", () => {
  it("peu de séances ces 4 dernières semaines : on remet d'abord le rythme", () => {
    const r = nextBlock({ sessions: [done("dressage", 3)], blocks: [], target: 3, now: NOW });
    expect(r.kind).toBe("fitness");
  });
  it("bon rythme : l'axe le moins travaillé, jamais celui du dernier bloc", () => {
    const sessions = [...many("dressage", 10), ...many("cso", 3, 2)];
    const r = nextBlock({ sessions, blocks: [lastBlock({ focus: "flat" })], target: 3, now: NOW });
    expect(r).toMatchObject({ kind: "focus" });
    expect(r.kind === "focus" && r.focus).not.toBe("flat");
    expect(r.kind === "focus" && r.focus).toBe("outdoor");
  });
  it("jamais deux fois de suite le même axe, même s'il reste le moins travaillé", () => {
    const sessions = [...many("balade", 6), ...many("dressage", 6, 2)];
    const r = nextBlock({ sessions, blocks: [lastBlock({ focus: "obstacles" })], target: 3, now: NOW });
    expect(r.kind === "focus" && r.focus).not.toBe("obstacles");
  });
  it("sans barres ni obstacles, on ne propose pas les obstacles ; sans chemins, pas l'extérieur", () => {
    const sessions = many("dressage", 10);
    const noJumps = nextBlock({ sessions, blocks: [], grounds: { poles: false, jumps: false, trails: true }, target: 3, now: NOW });
    expect(noJumps.kind === "focus" && noJumps.focus).toBe("outdoor");
    const noTrails = nextBlock({ sessions, blocks: [], grounds: { poles: true, jumps: true, trails: false }, target: 3, now: NOW });
    expect(noTrails.kind === "focus" && noTrails.focus).toBe("obstacles");
  });
  it("le rang suit les blocs déjà faits, et la raison est écrite", () => {
    const r = nextBlock({ sessions: many("dressage", 10), blocks: [lastBlock({ id: "a" }), lastBlock({ id: "b" })], target: 3, now: NOW });
    expect(r.number).toBe(3);
    expect(r.reason.length).toBeGreaterThan(20);
  });
});

describe("le prochain bloc reste possible pour ce cheval", () => {
  it("jamais un axe impossible, même le moins travaillé", () => {
    const sessions = [...many("dressage", 10), ...many("balade", 6, 2)];
    const r = nextBlock({ sessions, blocks: [lastBlock({ focus: "outdoor" })], possible: ["flat", "outdoor", "groundwork"], target: 3, now: NOW });
    expect(r).toMatchObject({ kind: "focus", focus: "flat" });
  });
});

describe("le prochain bloc tient compte de « Comment c'était ? »", () => {
  const feel = (ago: number, f: "easy" | "right" | "hard") => ({ date: day(ago), feel: f });
  const sessions = [...many("dressage", 10), ...many("cso", 3, 2)];

  it("tout paraît facile : l'axe le plus exigeant possible, les obstacles", () => {
    const r = nextBlock({ sessions, blocks: [lastBlock({ focus: "flat" })], target: 3, now: NOW, feels: [feel(2, "easy"), feel(5, "easy"), feel(9, "right")] });
    expect(r.kind === "focus" && r.focus).toBe("obstacles");
    expect(r.reason).toContain("faciles");
  });

  it("…mais jamais sans barres ni obstacles, ni deux fois de suite", () => {
    const easy = [feel(2, "easy"), feel(5, "easy")];
    const noJumps = nextBlock({ sessions, blocks: [], grounds: { poles: false, jumps: false, trails: true }, target: 3, now: NOW, feels: easy });
    expect(noJumps.kind === "focus" && noJumps.focus).not.toBe("obstacles");
    const again = nextBlock({ sessions, blocks: [lastBlock({ focus: "obstacles" })], target: 3, now: NOW, feels: easy });
    expect(again.kind === "focus" && again.focus).not.toBe("obstacles");
  });

  it("surtout « Dur » : la raison le dit (les séances gardent leur durée)", () => {
    const r = nextBlock({ sessions, blocks: [lastBlock()], target: 3, now: NOW, feels: [feel(2, "hard"), feel(6, "right")] });
    expect(r.reason).toContain("gardent leur durée");
  });
});
