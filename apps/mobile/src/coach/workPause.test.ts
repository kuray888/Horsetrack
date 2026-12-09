import { describe, expect, it } from "vitest";
import type { HorseRecoveryStatus } from "@/onboarding/store";
import { PAUSE_INJURY_TYPE, expectedEnd, pausePlan, pauseStatus, repriseEnd, repriseWeeks, resumedRecord, sinceDate, stopWorkPatch, type WorkPause } from "./workPause";

const now = new Date(2026, 11, 9, 10);
type Inj = { id: string; type: string; occurredAt: Date | null; recoveryStatus: HorseRecoveryStatus | null; note: string };

describe("« Mon cheval s'arrête » : ce que l'app enregistre", () => {
  const horse = { fitnessLevel: "GOOD" as const, injuries: [] as Inj[] };
  it("blessure ou maladie : une blessure en cours, datée du début de l'arrêt (le coach ne propose plus rien)", () => {
    const since = new Date(2026, 11, 2);
    const p = stopWorkPatch(horse, { reason: "injury", since, length: "weeks", vetSeen: true }, () => "i1");
    expect(p.injuries).toEqual([{ id: "i1", type: PAUSE_INJURY_TYPE.injury, occurredAt: since, recoveryStatus: "IN_PROGRESS", note: "" }]);
    expect(p.fitnessLevel).toBe("GOOD");
    expect(stopWorkPatch(horse, { reason: "illness", since, length: "unknown", vetSeen: null }, () => "i2").injuries[0].type).toBe(PAUSE_INJURY_TYPE.illness);
  });
  it("repos, vacances ou retraite : au repos, sans blessure inventée", () => {
    const p = stopWorkPatch(horse, { reason: "rest", since: now, length: "weeks", vetSeen: null }, () => "x");
    expect(p).toEqual({ fitnessLevel: "RESTING", injuries: [] });
    expect(stopWorkPatch(horse, { reason: "retired", since: now, length: "unknown", vetSeen: null }, () => "x").fitnessLevel).toBe("RESTING");
  });
  it("une blessure déjà en cours n'est pas dédoublée", () => {
    const injured = { fitnessLevel: null, injuries: [{ id: "a", type: "Tendon", occurredAt: null, recoveryStatus: "IN_PROGRESS" as const, note: "" }] };
    expect(stopWorkPatch(injured, { reason: "injury", since: now, length: "weeks", vetSeen: true }, () => "b").injuries).toHaveLength(1);
  });
});

describe("dates de l'arrêt", () => {
  it("depuis : aujourd'hui, cette semaine (3 j), ce mois-ci (2 sem.), plus longtemps (2 mois)", () => {
    expect(sinceDate("today", now).getDate()).toBe(9);
    expect(sinceDate("week", now).getDate()).toBe(6);
    expect(sinceDate("month", now).getDate()).toBe(25);
    expect(sinceDate("longer", now).getMonth()).toBe(9);
  });
  it("reprise prévue : quelques jours = 1 sem., des semaines = 4, des mois = 3 mois ; inconnue ou retraite : aucune date", () => {
    const since = new Date(2026, 11, 1);
    expect(expectedEnd({ reason: "rest", since, length: "days", vetSeen: null })?.getDate()).toBe(8);
    expect(expectedEnd({ reason: "rest", since, length: "weeks", vetSeen: null })?.getDate()).toBe(29);
    expect(expectedEnd({ reason: "rest", since, length: "months", vetSeen: null })?.getMonth()).toBe(2);
    expect(expectedEnd({ reason: "injury", since, length: "unknown", vetSeen: true })).toBeNull();
    expect(expectedEnd({ reason: "retired", since, length: "months", vetSeen: null })).toBeNull();
  });
  it("reprise progressive d'autant plus longue que l'arrêt a duré", () => {
    expect(repriseWeeks(7)).toBe(1);
    expect(repriseWeeks(30)).toBe(2);
    expect(repriseWeeks(80)).toBe(4);
    expect(repriseWeeks(200)).toBe(6);
  });
});

describe("le plan de Gin pendant l'arrêt", () => {
  const base: WorkPause = { reason: "injury", since: new Date(2026, 11, 2), length: "weeks", vetSeen: false };
  it("blessé, vétérinaire pas encore vu : le premier conseil est de l'appeler", () => {
    const plan = pausePlan(base, "Recette", now);
    expect(plan.callVet).toBe(true);
    expect(plan.steps[0]).toMatch(/vétérinaire/);
  });
  it("jamais de diagnostic, de traitement ni de dose", () => {
    for (const reason of ["injury", "illness", "rest", "retired"] as const) {
      for (const s of pausePlan({ ...base, reason, vetSeen: true }, "Recette", now).steps) {
        expect(s).not.toMatch(/\bmg\b|dose|anti-inflammatoire|glace|bande|traitement|diagnostic/i);
      }
    }
  });
  it("repos : une date de reprise et la reprise progressive annoncée", () => {
    const plan = pausePlan({ reason: "rest", since: new Date(2026, 11, 1), length: "weeks", vetSeen: null }, "Recette", now);
    expect(plan.callVet).toBe(false);
    expect(plan.resumeOn?.getDate()).toBe(29);
    expect(plan.repriseWeeks).toBe(2);
    expect(plan.steps.join(" ")).toMatch(/reprend le travail/);
  });
  it("retraite : pas de reprise, son carnet continue", () => {
    const plan = pausePlan({ reason: "retired", since: now, length: "unknown", vetSeen: null }, "Recette", now);
    expect(plan.resumeOn).toBeNull();
    expect(plan.repriseWeeks).toBe(0);
  });
});

describe("onglet Coach : où en est l'arrêt", () => {
  const fit = { fitnessLevel: "GOOD" as const, injuries: [] };
  it("au travail, à l'arrêt (repos ou blessure en cours), en reprise, reprise finie", () => {
    expect(pauseStatus(fit, null, now)).toBe("working");
    expect(pauseStatus({ fitnessLevel: "RESTING", injuries: [] }, null, now)).toBe("stopped");
    expect(pauseStatus({ fitnessLevel: "GOOD", injuries: [{ recoveryStatus: "IN_PROGRESS" as const }] }, null, now)).toBe("stopped");
    expect(pauseStatus({ fitnessLevel: "REOPENING", injuries: [] }, { repriseUntil: "2026-12-20T00:00:00.000Z" }, now)).toBe("reprise");
    expect(pauseStatus({ fitnessLevel: "REOPENING", injuries: [] }, { repriseUntil: "2026-12-01T00:00:00.000Z" }, now)).toBe("reprise_done");
    expect(pauseStatus({ fitnessLevel: "REOPENING", injuries: [] }, null, now)).toBe("working");
  });
  it("fin de la reprise : selon la durée réelle de l'arrêt", () => {
    expect(repriseEnd("2026-12-02T00:00:00.000Z", now).getDate()).toBe(16);
    expect(repriseEnd("2026-09-01T00:00:00.000Z", now).getMonth()).toBe(0);
  });
});

describe("« Il reprend le travail » : la reprise est notée, d'où qu'on le touche", () => {
  it("garde la raison et le début de l'arrêt, note le début et la fin de la reprise", () => {
    const r = resumedRecord({ reason: "injury", since: "2026-11-25T00:00:00.000Z", length: "weeks", vetSeen: true, repriseUntil: null }, now);
    expect(r).toMatchObject({ reason: "injury", since: "2026-11-25T00:00:00.000Z", repriseFrom: now.toISOString() });
    expect(new Date(r.repriseUntil!).getTime()).toBeGreaterThan(now.getTime());
  });
  it("arrêt jamais déclaré : repos de 2 semaines supposé", () => {
    const r = resumedRecord(null, now);
    expect(r.reason).toBe("rest");
    expect(new Date(r.repriseUntil!).getDate()).toBe(16);
  });
});
