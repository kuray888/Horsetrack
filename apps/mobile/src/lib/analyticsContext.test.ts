import { describe, expect, it } from "vitest";
import { nextAnalyticsSession, resolveBuildChannel, uuidv7, SESSION_IDLE_MS, SESSION_MAX_MS } from "./analyticsContext";

describe("resolveBuildChannel", () => {
  it("Metro / client de dev : development, quel que soit le profil", () => {
    expect(resolveBuildChannel("production", true)).toBe("development");
  });

  it("reprend le profil EAS déclaré", () => {
    expect(resolveBuildChannel("production", false)).toBe("production");
    expect(resolveBuildChannel("preview", false)).toBe("preview");
    expect(resolveBuildChannel("simulator", false)).toBe("simulator");
  });

  it("profil absent ou inconnu : unknown (jamais confondu avec la production)", () => {
    expect(resolveBuildChannel(undefined, false)).toBe("unknown");
    expect(resolveBuildChannel("", false)).toBe("unknown");
    expect(resolveBuildChannel("staging", false)).toBe("unknown");
  });
});

describe("uuidv7", () => {
  const bytes = new Uint8Array(10).fill(0xff);

  it("format UUID version 7, variante RFC 4122", () => {
    const id = uuidv7(1_765_000_000_000, bytes);
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("les 48 premiers bits portent l'horodatage en millisecondes", () => {
    const now = 1_765_000_000_000;
    const id = uuidv7(now, bytes);
    expect(parseInt(id.replace(/-/g, "").slice(0, 12), 16)).toBe(now);
  });

  it("deux aléas différents donnent deux identifiants différents", () => {
    expect(uuidv7(0, new Uint8Array(10))).not.toBe(uuidv7(0, bytes));
  });
});

describe("nextAnalyticsSession", () => {
  let n = 0;
  const newId = () => `id-${++n}`;

  it("premier événement : nouvelle session, démarrée maintenant", () => {
    const s = nextAnalyticsSession(null, 1_000, newId);
    expect(s).toEqual({ id: expect.any(String), startedAt: 1_000, lastActiveAt: 1_000 });
  });

  it("événements rapprochés : même session, activité prolongée", () => {
    const a = nextAnalyticsSession(null, 0, newId);
    const b = nextAnalyticsSession(a, SESSION_IDLE_MS - 1, newId);
    expect(b.id).toBe(a.id);
    expect(b.lastActiveAt).toBe(SESSION_IDLE_MS - 1);
  });

  it("plus de 30 min sans événement (app en arrière-plan) : nouvelle session", () => {
    const a = nextAnalyticsSession(null, 0, newId);
    const b = nextAnalyticsSession(a, SESSION_IDLE_MS + 1, newId);
    expect(b.id).not.toBe(a.id);
    expect(b.startedAt).toBe(SESSION_IDLE_MS + 1);
  });

  it("plus de 24 h d'affilée : nouvelle session (règle PostHog)", () => {
    let s = nextAnalyticsSession(null, 0, newId);
    const first = s.id;
    for (let t = 0; t <= SESSION_MAX_MS; t += SESSION_IDLE_MS / 2) s = nextAnalyticsSession(s, t, newId);
    s = nextAnalyticsSession(s, SESSION_MAX_MS + 1, newId);
    expect(s.id).not.toBe(first);
  });

  it("horloge qui recule : nouvelle session plutôt qu'un identifiant daté après l'événement", () => {
    const a = nextAnalyticsSession(null, 10_000, newId);
    const b = nextAnalyticsSession(a, 5_000, newId);
    expect(b.id).not.toBe(a.id);
    expect(b.startedAt).toBe(5_000);
  });
});
