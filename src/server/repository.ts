import { stableHash } from "@/lib/hash";
import { applyOperation } from "@/lib/merge";
import type { DocumentRecord, SyncOperation, VersionRecord } from "@/lib/types";
import { createSeedDocument, createSeedVersion, demoDocumentId } from "./seed";
import { getMongoDb } from "./mongo";
import {
  memoryApplyOperations,
  memoryCreateVersion,
  memoryGetDocument,
  memoryGetVersion,
  memoryListVersions
} from "./memory-store";

async function getCollections() {
  try {
    const db = await getMongoDb();
    if (!db) return null;
    return {
      documents: db.collection<DocumentRecord>("documents"),
      operations: db.collection<SyncOperation>("operations"),
      versions: db.collection<VersionRecord>("versions")
    };
  } catch {
    return null;
  }
}

export async function getDocument(documentId = demoDocumentId) {
  const collections = await getCollections();
  if (!collections) return memoryGetDocument(documentId);

  let document = (await collections.documents.findOne({ id: documentId })) as DocumentRecord | null;
  if (!document) {
    document = createSeedDocument();
    await collections.documents.updateOne({ id: document.id }, { $setOnInsert: document }, { upsert: true });
    await collections.versions.updateOne(
      { id: "version-initial" },
      { $setOnInsert: createSeedVersion(document) },
      { upsert: true }
    );
  }

  return document;
}

export async function listVersions(documentId: string) {
  const collections = await getCollections();
  if (!collections) return memoryListVersions(documentId);

  return (await collections.versions.find({ documentId }).sort({ createdAt: -1 }).limit(30).toArray()) as VersionRecord[];
}

export async function applyOperations(documentId: string, operations: SyncOperation[]) {
  const collections = await getCollections();
  if (!collections) return memoryApplyOperations(documentId, operations);

  let document = await getDocument(documentId);
  if (!document) {
    return { document: null, accepted: [], rejected: operations.map((op) => ({ id: op.id, reason: "Document not found" })) };
  }

  const accepted: string[] = [];
  const rejected: Array<{ id: string; reason: string }> = [];
  const ordered = [...operations].sort((left, right) => left.lamport - right.lamport || left.id.localeCompare(right.id));

  for (const operation of ordered) {
    const existing = await collections.operations.findOne({ id: operation.id });
    if (existing) {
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

    await collections.operations.insertOne(operation);
    await collections.documents.updateOne({ id: document.id, tenantId: document.tenantId }, { $set: document });
    accepted.push(operation.id);
  }

  return { document, accepted, rejected };
}

export async function createVersion(version: VersionRecord) {
  const collections = await getCollections();
  if (!collections) return memoryCreateVersion(version);
  await collections.versions.insertOne(version);
  return version;
}

export async function getVersion(documentId: string, versionId: string) {
  const collections = await getCollections();
  if (!collections) return memoryGetVersion(documentId, versionId);
  return (await collections.versions.findOne({ documentId, id: versionId })) as VersionRecord | null;
}
