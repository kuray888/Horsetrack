import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase", () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: "t" } } }) } },
}));

import { getScanStatus } from "./scanApi";

afterEach(() => vi.unstubAllGlobals());

describe("état du scan", () => {
  it("sans réponse : hors ligne (null)", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("Network request failed");
    });
    expect(await getScanStatus()).toBeNull();
  });

  it("serveur qui répond une erreur (route absente, panne) : indisponible, pas « hors ligne »", async () => {
    vi.stubGlobal("fetch", async () => new Response("Not found", { status: 404 }));
    expect(await getScanStatus()).toMatchObject({ available: false });
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 500 }));
    expect(await getScanStatus()).toMatchObject({ available: false });
  });
});
