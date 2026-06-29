import { stableHash } from "@/lib/hash";
import type { DocumentRecord, Role, UserSession, VersionRecord } from "@/lib/types";

export const demoDocumentId = "doc-assessment-brief";
export const demoTenantId = "tenant-house-of-edtech";

export const demoUsers: Record<Role, UserSession> = {
  owner: {
    userId: "user-owner",
    name: "Aarav Owner",
    email: "owner@example.com",
    tenantId: demoTenantId,
    role: "owner"
  },
  editor: {
    userId: "user-editor",
    name: "Mira Editor",
    email: "editor@example.com",
    tenantId: demoTenantId,
    role: "editor"
  },
  viewer: {
    userId: "user-viewer",
    name: "Noah Viewer",
    email: "viewer@example.com",
    tenantId: demoTenantId,
    role: "viewer"
  }
};

export const initialContent = [
  "Local-first collaboration plan",
  "",
  "This document opens and edits from IndexedDB first. Network sync happens in the background, and conflicts are merged deterministically.",
  "",
  "Try this:",
  "- Switch to Viewer and attempt to edit.",
  "- Turn your browser offline, type a few lines, then reconnect.",
  "- Capture a version, edit again, and restore the older snapshot safely."
].join("\n");

export function createSeedDocument(): DocumentRecord {
  return {
    id: demoDocumentId,
    tenantId: demoTenantId,
    title: "Assessment 2 Collaborative Brief",
    content: initialContent,
    revision: 1,
    hash: stableHash(initialContent),
    updatedAt: new Date().toISOString()
  };
}

export function createSeedVersion(document: DocumentRecord): VersionRecord {
  return {
    id: "version-initial",
    documentId: document.id,
    tenantId: document.tenantId,
    authorId: "system",
    authorName: "System",
    label: "Initial baseline",
    content: document.content,
    revision: document.revision,
    hash: document.hash,
    createdAt: document.updatedAt
  };
}
