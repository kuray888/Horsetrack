import { describe, expect, it } from "vitest";
import { isMissingTable } from "./missingTable";

describe("table pas encore créée", () => {
  it("reconnue par son code ou son message", () => {
    expect(isMissingTable({ code: "PGRST205", message: "Could not find the table 'public.program_blocks' in the schema cache" })).toBe(true);
    expect(isMissingTable({ code: "42P01" })).toBe(true);
    expect(isMissingTable({ message: 'relation "program_blocks" does not exist' })).toBe(true);
  });
  it("un vrai refus ou une panne réseau n'en est pas une", () => {
    expect(isMissingTable({ code: "42501", message: "permission denied" })).toBe(false);
    expect(isMissingTable({ code: "P0001", message: "program_block: unknown kind" })).toBe(false);
    expect(isMissingTable({ message: "Network request failed" })).toBe(false);
    expect(isMissingTable(null)).toBe(false);
  });
});
