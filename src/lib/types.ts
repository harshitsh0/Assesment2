export type Role = "owner" | "editor" | "viewer";

export type UserSession = {
  userId: string;
  name: string;
  email: string;
  tenantId: string;
  role: Role;
};

export type DocumentRecord = {
  id: string;
  tenantId: string;
  title: string;
  content: string;
  revision: number;
  hash: string;
  updatedAt: string;
};

export type SyncOperation = {
  id: string;
  documentId: string;
  tenantId: string;
  actorId: string;
  actorName: string;
  actorRole: Role;
  baseRevision: number;
  baseContent: string;
  content: string;
  clientSeq: number;
  lamport: number;
  createdAt: string;
};

export type VersionRecord = {
  id: string;
  documentId: string;
  tenantId: string;
  authorId: string;
  authorName: string;
  label: string;
  content: string;
  revision: number;
  hash: string;
  createdAt: string;
};

export type SyncResponse = {
  document: DocumentRecord;
  accepted: string[];
  rejected: Array<{ id: string; reason: string }>;
  versions: VersionRecord[];
};
