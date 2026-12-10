import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Les trois endroits qui changent l'appareil de compte passent par la même
// purge : l'inscription d'un nouveau compte héritait du prénom, de la séance
// offerte et des rappels du précédent parce que sa liste était à part.
describe("purge des données propres à l'appareil", () => {
  for (const file of ["app/(auth)/login.tsx", "app/(onboarding)/account.tsx", "app/(tabs)/profile.tsx"]) {
    it(`${file} appelle purgeDeviceOnlyData`, () => {
      expect(readFileSync(file, "utf8")).toMatch(/purgeDeviceOnlyData\(\)/);
    });
  }
});
