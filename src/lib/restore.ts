import type { SyncOperation, UserSession, VersionRecord } from "./types";

export function createRestoreOperation(args: {
  documentId: string;
  tenantId: string;
  session: UserSession;
  currentContent: string;
  currentRevision: number;
  version: VersionRecord;
  clientSeq: number;
}): SyncOperation {
  return {
    id: crypto.randomUUID(),
    documentId: args.documentId,
    tenantId: args.tenantId,
    actorId: args.session.userId,
    actorName: args.session.name,
    actorRole: args.session.role,
    baseRevision: args.currentRevision,
    baseContent: args.currentContent,
    content: args.version.content,
    clientSeq: args.clientSeq,
    lamport: args.currentRevision + args.clientSeq + 1,
    createdAt: new Date().toISOString()
  };
}
