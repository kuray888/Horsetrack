import { describe, expect, it } from "vitest";
import { resolveBuildChannel } from "./analyticsContext";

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
