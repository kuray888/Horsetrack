import { describe, expect, it } from "vitest";
import { trialRecap } from "./trialRecap";

const now = new Date(2026, 11, 10, 12, 0);
const inDays = (n: number) => new Date(now.getTime() + n * 86_400_000).toISOString();
const own = new Set(["h1"]);
const at = (day: number, horseId: string | null = "h1") => ({ date: new Date(2026, 11, day, 9), horseId });

const base = {
  status: "trialing",
  trialEndsAt: inDays(2),
  billingPeriod: "ANNUAL",
  ownHorseIds: own,
  sessions: [
    { ...at(1), completed: true },
    { ...at(5), completed: true },
    { ...at(6), completed: false },
    { ...at(7, "shared"), completed: true },
  ],
  appointments: [at(3)],
  journal: [] as { date: Date; horseId: string | null }[],
  now,
};

describe("trialRecap", () => {
  it("compte les faits de l'essai, sur les chevaux à soi, séances faites seulement", () => {
    const r = trialRecap(base);
    expect(r).toMatchObject({ daysLeft: 2, renews: true, sessions: 2, care: 1, memories: 0 });
  });

  it("rien avant les 3 derniers jours, ni après la fin", () => {
    expect(trialRecap({ ...base, trialEndsAt: inDays(4) })).toBeNull();
    expect(trialRecap({ ...base, trialEndsAt: inDays(-1) })).toBeNull();
  });

  it("jamais hors essai ni pour un Premium offert", () => {
    expect(trialRecap({ ...base, status: "active" })).toBeNull();
    expect(trialRecap({ ...base, promotional: true })).toBeNull();
  });

  it("abonnement qui continuera sans activité : rien à rappeler, pas de carte", () => {
    expect(trialRecap({ ...base, sessions: [], appointments: [] })).toBeNull();
  });

  it("essai qui s'arrêtera : la carte s'affiche même sans activité", () => {
    expect(trialRecap({ ...base, sessions: [], appointments: [], willRenew: false })).toMatchObject({ renews: false });
    expect(trialRecap({ ...base, sessions: [], appointments: [], billingPeriod: null })).toMatchObject({ renews: false });
  });
});
