import { describe, expect, it } from "vitest";
import { crashEventProps } from "./crashReport";

const hermesStack = [
  "TypeError: Cannot read property 'name' of undefined (Tornado)",
  "    at HorseCard (address at main.jsbundle:1:345678)",
  "    at renderWithHooks (address at main.jsbundle:1:12345)",
].join("\n");

describe("crashEventProps", () => {
  it("type d'erreur et première ligne de la pile, jamais le message", () => {
    const props = crashEventProps({ name: "TypeError", message: "Cannot read property 'name' of undefined (Tornado)", stack: hermesStack, isFatal: true }, "global");
    expect(props).toEqual({ fatal: true, source: "global", error_name: "TypeError", frame: "HorseCard@1:345678" });
    expect(JSON.stringify(props)).not.toContain("Tornado");
  });

  it("pile absente : frame inconnue", () => {
    expect(crashEventProps({ name: "Error", message: "x", stack: null, isFatal: false }, "render").frame).toBe("unknown");
  });

  it("nom absent (ancien enregistrement) ou suspect : Error", () => {
    expect(crashEventProps({ message: "x", stack: null, isFatal: true }, "global").error_name).toBe("Error");
    expect(crashEventProps({ name: "jean@mail.fr", message: "x", stack: null, isFatal: true }, "global").error_name).toBe("Error");
  });

  it("ligne de pile au format sans parenthèses", () => {
    const stack = "Error: boom\n    at anonymous@index.android.bundle:1:999";
    expect(crashEventProps({ name: "Error", message: "boom", stack, isFatal: true }, "global").frame).toBe("anonymous@1:999");
  });
});
