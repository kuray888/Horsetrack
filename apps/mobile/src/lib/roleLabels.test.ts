import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/** Chaque libellé de rôle passe par t() : « Demi-pension » restait en
 * français dans la fenêtre de partage en anglais. */
describe("libellés des rôles de partage", () => {
  it("aucun libellé littéral dans ROLE_LABEL ni ROLE_LABEL_SHORT", () => {
    const src = readFileSync(join(__dirname, "sharing.ts"), "utf8");
    for (const name of ["ROLE_LABEL", "ROLE_LABEL_SHORT"]) {
      const block = new RegExp(`export const ${name}: Record<CollaboratorRole, string> = \\{([\\s\\S]*?)\\};`).exec(src)?.[1] ?? "";
      expect(block).not.toBe("");
      const literals = block.split("\n").filter((l) => /:\s*"/.test(l));
      expect(literals, name).toEqual([]);
    }
  });
});
