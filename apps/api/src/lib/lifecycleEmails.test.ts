import { describe, expect, it } from "vitest";
import { dueLifecycleEmail, lifecycleEmailContent, type LifecycleFacts } from "./lifecycleEmails";

const now = new Date("2026-12-20T08:00:00Z");
const ago = (d: number) => new Date(now.getTime() - d * 86_400_000);
const base: LifecycleFacts = {
  accountCreatedAt: ago(1),
  ownsHorse: true,
  horseName: "Tornado",
  careCount: 0,
  lastActivityAt: ago(1),
  sent: [],
  optedOut: false,
};

describe("dueLifecycleEmail", () => {
  it("bienvenue dans les 2 premiers jours, une seule fois", () => {
    expect(dueLifecycleEmail(base, now)?.kind).toBe("welcome");
    expect(dueLifecycleEmail({ ...base, sent: ["welcome"] }, now)).toBeNull();
  });

  it("premier soin entre J3 et J6, seulement sans soin noté et avec un cheval à soi", () => {
    const j4 = { ...base, accountCreatedAt: ago(4), sent: ["welcome"] };
    expect(dueLifecycleEmail(j4, now)?.kind).toBe("first_care");
    expect(dueLifecycleEmail({ ...j4, careCount: 1 }, now)).toBeNull();
    expect(dueLifecycleEmail({ ...j4, ownsHorse: false }, now)).toBeNull();
    expect(dueLifecycleEmail({ ...j4, accountCreatedAt: ago(8) }, now)).toBeNull();
  });

  it("retour entre 14 et 60 jours sans rien noter, une fois par période d'inactivité", () => {
    const idle = { ...base, accountCreatedAt: ago(90), lastActivityAt: ago(15), sent: ["welcome"] };
    const due = dueLifecycleEmail(idle, now);
    expect(due?.kind).toBe("comeback");
    expect(dueLifecycleEmail({ ...idle, sent: [...idle.sent, due!.key] }, now)).toBeNull();
    expect(dueLifecycleEmail({ ...idle, lastActivityAt: ago(10) }, now)).toBeNull();
    expect(dueLifecycleEmail({ ...idle, lastActivityAt: ago(61) }, now)).toBeNull();
  });

  it("jamais à qui s'est désinscrit", () => {
    expect(dueLifecycleEmail({ ...base, optedOut: true }, now)).toBeNull();
  });
});

describe("lifecycleEmailContent", () => {
  it("chaque e-mail porte le lien de désinscription et le nom du cheval", () => {
    for (const kind of ["welcome", "first_care", "comeback"] as const) {
      const { body } = lifecycleEmailContent(kind, "Tornado", "https://exemple.test/desinscription");
      expect(body).toContain("https://exemple.test/desinscription");
      expect(body).toContain("Tornado");
    }
  });
});
