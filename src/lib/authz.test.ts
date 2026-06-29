import { describe, expect, it } from "vitest";
import { assertCanSync, canEdit, canManage } from "./authz";

describe("authorization helpers", () => {
  it("allows owners and editors to sync", () => {
    expect(canEdit("owner")).toBe(true);
    expect(canEdit("editor")).toBe(true);
    expect(canManage("owner")).toBe(true);
  });

  it("rejects viewer state pushes", () => {
    expect(canEdit("viewer")).toBe(false);
    expect(() => assertCanSync("viewer")).toThrow("Viewers cannot push");
  });
});
