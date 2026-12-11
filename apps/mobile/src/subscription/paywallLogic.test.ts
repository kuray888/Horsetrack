import { describe, it, expect } from "vitest";
import {
  annualSavingsPercent,
  annualFreeMonths,
  formatDayMonth,
  formatFullDate,
  joinNames,
  orderedBenefits,
  personalValueLines,
  PAYWALL_PLACEMENTS,
  shouldShowRemindersUpsell,
  hasFreeReminderSlot,
  formatStorePrice,
  isStoreRedeemUrl,
  parsePlacement,
  parseTrialPeriod,
  paywallCopy,
  trialDurationLabel,
  trialEndDate,
  trialReminderDate,
} from "./paywallLogic";

describe("annualSavingsPercent", () => {
  it("arrondit l'économie à l'entier inférieur (jamais surestimée)", () => {
    // 39,99 / (3,99 × 12 = 47,88) → 16,48 % d'économie
    expect(annualSavingsPercent(3.99, 39.99)).toBe(16);
  });

  it("renvoie null sans économie réelle ou sans prix", () => {
    expect(annualSavingsPercent(3.99, 47.88)).toBeNull();
    expect(annualSavingsPercent(3.99, 60)).toBeNull();
    expect(annualSavingsPercent(0, 39.99)).toBeNull();
  });
});

describe("essai", () => {
  it("lit la période d'essai du store", () => {
    expect(parseTrialPeriod("MONTH", 1)).toEqual({ unit: "MONTH", count: 1 });
    expect(parseTrialPeriod("day", 7)).toEqual({ unit: "DAY", count: 7 });
    expect(parseTrialPeriod(null, 1)).toBeNull();
    expect(parseTrialPeriod("MONTH", 0)).toBeNull();
    expect(parseTrialPeriod("FORTNIGHT", 1)).toBeNull();
  });

  it("libelle la durée en français", () => {
    expect(trialDurationLabel({ unit: "MONTH", count: 1 })).toBe("1 mois");
    expect(trialDurationLabel({ unit: "DAY", count: 7 })).toBe("7 jours");
    expect(trialDurationLabel({ unit: "WEEK", count: 2 })).toBe("2 semaines");
    expect(trialDurationLabel({ unit: "YEAR", count: 1 })).toBe("1 an");
  });

  it("calcule la fin d'essai en mois calendaires", () => {
    const start = new Date(2026, 8, 25, 10, 0);
    const end = trialEndDate(start, { unit: "MONTH", count: 1 });
    expect(end.getFullYear()).toBe(2026);
    expect(end.getMonth()).toBe(9);
    expect(end.getDate()).toBe(25);
  });

  it("prévient 2 jours avant la fin, sinon la veille, jamais dans le passé", () => {
    const now = new Date(2026, 8, 25, 10, 0);
    const inAMonth = new Date(2026, 9, 25, 10, 0);
    expect(trialReminderDate(inAMonth, now)?.getDate()).toBe(23);

    // Moins de 2 jours avant la fin : la veille.
    const inThirtyHours = new Date(2026, 8, 26, 16, 0);
    expect(trialReminderDate(inThirtyHours, now)?.getDate()).toBe(25);

    const inTwelveHours = new Date(2026, 8, 25, 22, 0);
    expect(trialReminderDate(inTwelveHours, now)).toBeNull();
  });
});

describe("dates", () => {
  it("omet l'année courante et écrit « 1er »", () => {
    const now = new Date(2026, 8, 25);
    expect(formatDayMonth(new Date(2026, 9, 25), now)).toBe("25 octobre");
    expect(formatDayMonth(new Date(2027, 0, 1), now)).toBe("1er janvier 2027");
    expect(formatFullDate(new Date(2026, 9, 25))).toBe("25 octobre 2026");
  });
});

describe("textes du paywall", () => {
  it("a un titre pour chaque contexte", () => {
    for (const p of PAYWALL_PLACEMENTS) {
      const copy = paywallCopy(p, ["Tornado"]);
      expect(copy.title.length).toBeGreaterThan(0);
      expect(copy.subtitle.length).toBeGreaterThan(0);
    }
  });

  it("personnalise l'onboarding selon le nombre de chevaux", () => {
    expect(paywallCopy("onboarding", ["Tornado"]).title).toBe("Ne rate plus aucun soin de Tornado.");
    expect(paywallCopy("onboarding", ["Tornado", "Ulysse"]).title).toBe("Garde Tornado et Ulysse dans ton écurie.");
    expect(paywallCopy("onboarding", []).title).toBe("Ne rate plus aucun soin de ton cheval.");
  });

  it("remonte le bénéfice du contexte en tête", () => {
    expect(orderedBenefits("sharing")[0]).toBe("sharing");
    expect(orderedBenefits("budget", 6)).toHaveLength(6);
    expect(new Set(orderedBenefits("budget", 6)).size).toBe(6);
    expect(orderedBenefits("profile")[0]).toBe("horses");
  });

  it("séance en direct et créneau météo : leur propre titre et leur bénéfice en tête", () => {
    expect(parsePlacement("live_ride")).toBe("live_ride");
    expect(parsePlacement("weather")).toBe("weather");
    expect(orderedBenefits("live_ride")[0]).toBe("ride");
    expect(orderedBenefits("weather")[0]).toBe("weather");
    expect(paywallCopy("live_ride", ["Tornado"]).title).toBe("Chaque mois de sorties avec Tornado, en chiffres.");
    expect(parsePlacement("history")).toBe("history");
    expect(parsePlacement("goals")).toBe("goals");
    expect(orderedBenefits("history")[0]).toBe("history");
    expect(orderedBenefits("goals")[0]).toBe("history");
    expect(paywallCopy("weather").title).toBe("Le bon moment pour monter, chaque jour.");
  });

  it("retombe sur « profile » pour un contexte inconnu", () => {
    expect(parsePlacement("sharing")).toBe("sharing");
    expect(parsePlacement("n'importe quoi")).toBe("profile");
    expect(parsePlacement(undefined)).toBe("profile");
  });

  it("énumère les prénoms", () => {
    expect(joinNames(["A"])).toBe("A");
    expect(joinNames(["A", "B", "C"])).toBe("A, B et C");
    expect(joinNames(["A", "B", "C", "D", "E"])).toBe("A, B et 3 autres");
  });
});

describe("shouldShowRemindersUpsell", () => {
  const now = new Date(2026, 8, 25);
  it("ne s'affiche qu'aux comptes gratuits avec au moins 3 rendez-vous santé", () => {
    expect(shouldShowRemindersUpsell({ premium: false, healthAppointments: 3, dismissedAt: null, now })).toBe(true);
    expect(shouldShowRemindersUpsell({ premium: false, healthAppointments: 2, dismissedAt: null, now })).toBe(false);
    expect(shouldShowRemindersUpsell({ premium: true, healthAppointments: 10, dismissedAt: null, now })).toBe(false);
  });

  it("reste masquée 14 jours après une fermeture", () => {
    const tenDaysAgo = new Date(2026, 8, 15);
    const twentyDaysAgo = new Date(2026, 8, 5);
    expect(shouldShowRemindersUpsell({ premium: false, healthAppointments: 5, dismissedAt: tenDaysAgo, now })).toBe(false);
    expect(shouldShowRemindersUpsell({ premium: false, healthAppointments: 5, dismissedAt: twentyDaysAgo, now })).toBe(true);
  });
});

describe("hasFreeReminderSlot", () => {
  const now = new Date(2026, 8, 25, 10);
  const appt = (id: string, date: Date, reminderNotificationId: string | null) => ({ id, date, reminderNotificationId });

  it("offre un rappel tant qu'aucun rendez-vous à venir n'en porte", () => {
    expect(hasFreeReminderSlot([], null, now)).toBe(true);
    expect(hasFreeReminderSlot([appt("a", new Date(2026, 8, 30), null)], null, now)).toBe(true);
  });

  it("n'en offre pas un deuxième", () => {
    expect(hasFreeReminderSlot([appt("a", new Date(2026, 8, 30), "n1")], null, now)).toBe(false);
  });

  it("libère la place une fois le rendez-vous passé (le jour même compte encore)", () => {
    expect(hasFreeReminderSlot([appt("a", new Date(2026, 8, 24), "n1")], null, now)).toBe(true);
    expect(hasFreeReminderSlot([appt("a", new Date(2026, 8, 25, 8), "n1")], null, now)).toBe(false);
  });

  it("laisse le rendez-vous modifié garder son propre rappel", () => {
    expect(hasFreeReminderSlot([appt("a", new Date(2026, 8, 30), "n1")], "a", now)).toBe(true);
  });
});

describe("formatStorePrice", () => {
  const plain = (s: string | null) => s?.replace(/\s/g, " ");
  it("met en forme en français dans la devise du store", () => {
    expect(plain(formatStorePrice(3.99, "EUR"))).toBe("3,99 €");
    expect(plain(formatStorePrice(39.99, "EUR"))).toBe("39,99 €");
  });
  it("garde la devise facturée, jamais remplacée par l'euro", () => {
    expect(formatStorePrice(3.99, "USD")).toContain("$");
  });
  it("renvoie null sans devise exploitable", () => {
    expect(formatStorePrice(3.99, null)).toBeNull();
    expect(formatStorePrice(3.99, "PAS_UNE_DEVISE")).toBeNull();
  });
});

describe("isStoreRedeemUrl", () => {
  it("n'accepte que les feuilles de rédemption officielles", () => {
    expect(isStoreRedeemUrl("https://apps.apple.com/redeem?ctx=offercodes&id=1&code=A")).toBe(true);
    expect(isStoreRedeemUrl("https://play.google.com/redeem?code=A")).toBe(true);
    expect(isStoreRedeemUrl("http://apps.apple.com/redeem?code=A")).toBe(false);
    expect(isStoreRedeemUrl("https://apps.apple.com.evil.fr/redeem?code=A")).toBe(false);
    expect(isStoreRedeemUrl("https://evil.fr/?https://apps.apple.com/redeem?")).toBe(false);
    expect(isStoreRedeemUrl("javascript:alert(1)")).toBe(false);
  });
});

describe("orderedBenefits : besoin coché à l'onboarding", () => {
  it("le bénéfice du besoin passe en tête, sans doublon", () => {
    const list = orderedBenefits("onboarding", 4, "competitions");
    expect(list[0]).toBe("competitions");
    expect(new Set(list).size).toBe(4);
  });

  it("sans besoin : l'ordre habituel", () => {
    expect(orderedBenefits("onboarding", 4, null)).toEqual(orderedBenefits("onboarding", 4));
  });
});

describe("paywallCopy : titre de l'onboarding selon le besoin coché", () => {
  it("concours, budget ou coach : le titre de ce bénéfice", () => {
    expect(paywallCopy("onboarding", ["Tornado"], "competitions").title).toBe(paywallCopy("competitions", ["Tornado"]).title);
    expect(paywallCopy("onboarding", ["Tornado"], "budget").title).toBe(paywallCopy("budget", ["Tornado"]).title);
  });

  it("rappels ou aucun besoin : le titre des soins, inchangé", () => {
    expect(paywallCopy("onboarding", ["Tornado"], "reminders").title).toBe(paywallCopy("onboarding", ["Tornado"]).title);
    expect(paywallCopy("onboarding", ["Tornado"], null).title).toBe(paywallCopy("onboarding", ["Tornado"]).title);
  });

  it("plusieurs chevaux : le titre de l'écurie reste prioritaire", () => {
    expect(paywallCopy("onboarding", ["A", "B"], "budget").title).toBe(paywallCopy("onboarding", ["A", "B"]).title);
  });
});


describe("annualFreeMonths", () => {
  it("3,99 €/mois et 39,99 €/an : près de 2 mois (1,98), jamais « 2 mois » tout court", () => {
    expect(annualFreeMonths(3.99, 39.99)).toEqual({ months: 2, approx: true });
  });
  it("compte rond : 10 €/mois et 100 €/an font exactement 2 mois", () => {
    expect(annualFreeMonths(10, 100)).toEqual({ months: 2, approx: false });
  });
  it("au-dessus d'un entier, arrondi vers le bas sans « près de »", () => {
    expect(annualFreeMonths(10, 97)).toEqual({ months: 2, approx: false });
  });
  it("moins d'un mois d'économie, ou annuel plus cher : rien", () => {
    expect(annualFreeMonths(3.99, 44.99)).toBeNull();
    expect(annualFreeMonths(3.99, 49.99)).toBeNull();
    expect(annualFreeMonths(0, 39.99)).toBeNull();
  });
});

describe("personalValueLines", () => {
  const now = new Date(2026, 11, 2, 10);
  it("sans donnée : les bénéfices génériques dans l'ordre du contexte", () => {
    const lines = personalValueLines({ placement: "vault", now });
    expect(lines.map((l) => l.key)).toEqual(["vault", "horses", "reminders"]);
  });
  it("cite le soin prévu et les deux chevaux, en tête", () => {
    const lines = personalValueLines({
      placement: "onboarding",
      horseNames: ["Floy", "Tornado"],
      nextCare: { label: "Vermifuge", date: new Date(2026, 11, 12) },
      now,
    });
    expect(lines.map((l) => l.key)).toEqual(["horses", "care", "coach"]);
    expect(lines[0].text).toContain("Floy");
    expect(lines[1].text).toContain("Vermifuge");
  });
  it("ignore un soin déjà passé", () => {
    const lines = personalValueLines({ placement: "reminders", nextCare: { label: "Maréchal", date: new Date(2026, 10, 20) }, now });
    expect(lines[0].key).toBe("reminders");
  });
  it("garde le bénéfice du contexte en premier", () => {
    const lines = personalValueLines({ placement: "budget", horseNames: ["A", "B", "C"], now, count: 2 });
    expect(lines.map((l) => l.key)).toEqual(["budget", "horses"]);
    expect(lines[1].text).toContain("3");
  });
});

describe("paywallCopy : paywalls de limite qui citent le cheval (1.4.0)", () => {
  it("2e cheval : le cheval déjà suivi est nommé, jamais un nom inventé", () => {
    expect(paywallCopy("horses", ["Floy"]).title).toBe("Ajoute un cheval à côté de Floy.");
    expect(paywallCopy("horses", []).title).toBe("Toute ton écurie, au même endroit.");
  });

  it("rappels et documents : au nom du cheval quand on le connaît", () => {
    expect(paywallCopy("reminders", ["Floy"]).title).toBe("Laisse Horsetrack se souvenir des rendez-vous de Floy.");
    expect(paywallCopy("reminders", []).title).toBe("Laisse Horsetrack se souvenir du prochain rendez-vous.");
    expect(paywallCopy("vault", ["Floy"]).title).toBe("Ordonnances, factures, carnet de Floy : tout est rangé.");
    expect(paywallCopy("vault", []).title).toBe("Ordonnances, factures, carnet : tout est rangé.");
  });
});

describe("prix du 1er janvier 2027 (6,99 €/mois, 49,99 €/an)", () => {
  it("l'annuel affiche 4 mois offerts et 40 % d'économie, jamais surestimés", () => {
    expect(annualFreeMonths(6.99, 49.99)).toEqual({ months: 4, approx: false });
    expect(annualSavingsPercent(6.99, 49.99)).toBe(40);
  });
});

describe("paywall du coach : le titre suit la fonction touchée (au nom du cheval)", () => {
  it("questions, semaine, programme, bilan", () => {
    expect(paywallCopy("coach", ["Recette"], null, "coach_question").title).toBe("Toutes tes questions à Gin sur Recette.");
    expect(paywallCopy("coach", ["Recette"], null, "coach_free_used").title).toBe("Toutes tes questions à Gin sur Recette.");
    expect(paywallCopy("coach", ["Recette"], null, "coach_week").title).toBe("Chaque séance de Recette, détaillée par Gin.");
    expect(paywallCopy("coach", ["Recette"], null, "coach_program").title).toBe("Toute la préparation de Recette, jusqu'au jour J.");
    expect(paywallCopy("coach", ["Recette"], null, "coach_summary").title).toBe("Le bilan du mois de Recette, écrit par Gin.");
  });
  it("un programme sans échéance ne parle jamais de « jour J »", () => {
    for (const f of ["coach_program_block", "coach_program_start", "coach_program_length", "coach_program_adapt", "coach_program_next", "coach_program_summary"]) {
      expect(paywallCopy("coach", ["Recette"], null, f).title).toBe("Le programme de Recette, semaine après semaine.");
    }
  });
  it("fonction inconnue ou absente : le titre général du coach", () => {
    expect(paywallCopy("coach", ["Recette"]).title).toBe("Un coach qui connaît ton cheval.");
    expect(paywallCopy("coach", ["Recette"], null, "autre").title).toBe("Un coach qui connaît ton cheval.");
  });
  it("sans nom de cheval : « ton cheval »", () => {
    expect(paywallCopy("coach", [], null, "coach_program").title).toBe("Toute la préparation de ton cheval, jusqu'au jour J.");
  });
});
