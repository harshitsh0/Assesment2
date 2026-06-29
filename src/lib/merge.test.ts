import { describe, expect, it } from "vitest";
import { mergeDocument } from "./merge";

describe("mergeDocument", () => {
  it("keeps a local edit when the server has not changed", () => {
    expect(mergeDocument("base", "local", "base")).toEqual({
      content: "local",
      conflicted: false
    });
  });

  it("converges deterministically for two conflicting edits", () => {
    const left = mergeDocument("base", "alpha", "zulu");
    const right = mergeDocument("base", "zulu", "alpha");

    expect(left).toEqual(right);
    expect(left.conflicted).toBe(true);
    expect(left.content).toContain("alpha");
    expect(left.content).toContain("zulu");
  });
});
