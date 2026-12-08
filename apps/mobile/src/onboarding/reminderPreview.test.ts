import { describe, expect, it } from "vitest";
import { reminderPreviews, shouldAskReminders } from "./reminderPreview";
import { weeklySummaryMessage } from "@/lib/weeklySummaryLogic";
import { monthlyReportMessage, nextMonthlyReportTrigger } from "@/lib/monthlyReportReminderLogic";

const now = new Date(2026, 11, 9, 10, 0);

describe("aperçu des rappels de l'onboarding", () => {
  it("le soin noté passe en premier, avec le vrai texte du rappel", () => {
    const list = reminderPreviews({
      horseName: "Floy",
      firstAction: { kind: "care", careType: "marechal", day: "2026-12-15", reminder: false },
      careLabel: "Maréchal-ferrant",
      now,
    });
    expect(list).toHaveLength(3);
    expect(list[0].kind).toBe("care");
    expect(list[0].title).toContain("Maréchal");
    expect(list[0].body).toContain("Floy");
  });

  it("soin demain alors que la veille 9 h est passée : le jour même à 8 h", () => {
    const [care] = reminderPreviews({
      horseName: "Floy",
      firstAction: { kind: "care", careType: "vaccination", day: "2026-12-10", reminder: false },
      careLabel: "Vaccin",
      now,
    });
    expect(care.when).toBe("Le jour même à 8 h");
  });

  it("sans soin noté : seulement les rappels que l'app enverra vraiment (dimanche, bilan du mois)", () => {
    const list = reminderPreviews({ horseName: "Floy", firstAction: null, careLabel: null, now });
    expect(list.map((p) => p.kind)).toEqual(["weekly", "monthly"]);
    expect(list[0]).toMatchObject(weeklySummaryMessage("Floy", 0));
    expect(list[1]).toMatchObject(monthlyReportMessage(nextMonthlyReportTrigger(now), "Floy"));
  });

  it("une première séance ne crée pas de rappel : elle n'apparaît pas", () => {
    const list = reminderPreviews({
      horseName: "Floy",
      firstAction: { kind: "session", activity: "dressage", day: "2026-12-10" },
      careLabel: null,
      now,
    });
    expect(list.map((p) => p.kind)).toEqual(["weekly", "monthly"]);
  });

  it("le bilan du mois arrive « le 1er »", () => {
    const list = reminderPreviews({ horseName: "Floy", firstAction: null, careLabel: null, now });
    expect(list[1].when).toBe("Le 1er janvier à 10 h");
  });

  it("chaque aperçu dit quand il arrive", () => {
    for (const p of reminderPreviews({ horseName: "Floy", firstAction: null, careLabel: null, now })) expect(p.when.length).toBeGreaterThan(0);
  });
});

describe("faut-il montrer l'écran des rappels ?", () => {
  it("seulement si la permission n'a jamais été demandée", () => {
    expect(shouldAskReminders("undetermined")).toBe(true);
    expect(shouldAskReminders("granted")).toBe(false);
    expect(shouldAskReminders("denied")).toBe(false);
  });
});
