import { describe, expect, it } from "vitest";
import { syncPayloadSchema } from "./validation";

const operation = {
  id: "89c82e10-4d2f-4d53-9f1a-79ad312b042f",
  documentId: "doc-assessment-brief",
  tenantId: "tenant-house-of-edtech",
  actorId: "user-owner",
  actorName: "Aarav Owner",
  actorRole: "owner",
  baseRevision: 1,
  baseContent: "base",
  content: "content",
  clientSeq: 1,
  lamport: 2,
  createdAt: "2026-06-29T00:00:00.000Z"
};

describe("syncPayloadSchema", () => {
  it("accepts a bounded valid operation batch", () => {
    expect(syncPayloadSchema.safeParse({ documentId: operation.documentId, operations: [operation] }).success).toBe(true);
  });

  it("rejects oversized operation batches", () => {
    const operations = Array.from({ length: 26 }, (_, index) => ({
      ...operation,
      id: `89c82e10-4d2f-4d53-9f1a-79ad312b04${String(index).padStart(2, "0")}`,
      clientSeq: index
    }));

    expect(syncPayloadSchema.safeParse({ documentId: operation.documentId, operations }).success).toBe(false);
  });
});
