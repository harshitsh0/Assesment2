import { describe, expect, it } from "vitest";
import { createRestoreOperation } from "./restore";
import type { UserSession, VersionRecord } from "./types";

describe("createRestoreOperation", () => {
  it("creates a normal sync operation instead of mutating shared history directly", () => {
    const session: UserSession = {
      userId: "user-editor",
      name: "Mira Editor",
      email: "editor@example.com",
      tenantId: "tenant-house-of-edtech",
      role: "editor"
    };
    const version: VersionRecord = {
      id: "version-1",
      documentId: "doc-assessment-brief",
      tenantId: session.tenantId,
      authorId: session.userId,
      authorName: session.name,
      label: "Before edits",
      content: "old",
      revision: 2,
      hash: "hash",
      createdAt: "2026-06-29T00:00:00.000Z"
    };

    const operation = createRestoreOperation({
      documentId: version.documentId,
      tenantId: session.tenantId,
      session,
      currentContent: "new",
      currentRevision: 5,
      version,
      clientSeq: 8
    });

    expect(operation.baseContent).toBe("new");
    expect(operation.content).toBe("old");
    expect(operation.actorRole).toBe("editor");
    expect(operation.baseRevision).toBe(5);
  });
});
