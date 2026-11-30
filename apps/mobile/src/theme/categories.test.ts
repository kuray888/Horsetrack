import { describe, expect, it } from "vitest";
import { categoryOfAppointment, categoryOfSession } from "@/theme/categories";

describe("catégories", () => {
  it("séance ou repos", () => {
    expect(categoryOfSession("cso")).toBe("seance");
    expect(categoryOfSession("repos")).toBe("repos");
  });
  it("soin pour la santé, planning pour le reste (concours, autre)", () => {
    expect(categoryOfAppointment("marechal")).toBe("soin");
    expect(categoryOfAppointment("concours")).toBe("planning");
  });
});
