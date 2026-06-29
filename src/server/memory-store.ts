import { applyOperation } from "@/lib/merge";
import type { DocumentRecord, SyncOperation, VersionRecord } from "@/lib/types";
import { stableHash } from "@/lib/hash";
import { createSeedDocument, createSeedVersion, demoDocumentId } from "./seed";

const document = createSeedDocument();

const state = {
  documents: new Map<string, DocumentRecord>([[document.id, document]]),
  operations: new Map<string, SyncOperation>(),
  versions: new Map<string, VersionRecord>([[createSeedVersion(document).id, createSeedVersion(document)]])
};

export async function memoryGetDocument(documentId = demoDocumentId) {
  return state.documents.get(documentId) ?? null;
}

export async function memoryListVersions(documentId: string) {
  return [...state.versions.values()]
    .filter((version) => version.documentId === documentId)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

export async function memoryApplyOperations(documentId: string, operations: SyncOperation[]) {
  let document = state.documents.get(documentId);
  if (!document) {
    return { document: null, accepted: [], rejected: operations.map((op) => ({ id: op.id, reason: "Document not found" })) };
  }

  const accepted: string[] = [];
  const rejected: Array<{ id: string; reason: string }> = [];
  const ordered = [...operations].sort((left, right) => left.lamport - right.lamport || left.id.localeCompare(right.id));

  for (const operation of ordered) {
    if (state.operations.has(operation.id)) {
      accepted.push(operation.id);
      continue;
    }

    if (operation.tenantId !== document.tenantId || operation.documentId !== document.id) {
      rejected.push({ id: operation.id, reason: "Tenant or document scope mismatch" });
      continue;
    }

    const merged = applyOperation(document.content, operation);
    document = {
      ...document,
      content: merged.content,
      revision: document.revision + 1,
      hash: stableHash(merged.content),
      updatedAt: new Date().toISOString()
    };
    state.documents.set(document.id, document);
    state.operations.set(operation.id, operation);
    accepted.push(operation.id);
  }

  return { document, accepted, rejected };
}

export async function memoryCreateVersion(version: VersionRecord) {
  state.versions.set(version.id, version);
  return version;
}

export async function memoryGetVersion(documentId: string, versionId: string) {
  const version = state.versions.get(versionId);
  return version?.documentId === documentId ? version : null;
}
