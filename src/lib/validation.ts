import { z } from "zod";

export const maxDocumentBytes = 250_000;
export const maxBatchOperations = 25;

const safeString = (max: number) =>
  z
    .string()
    .max(max)
    .refine((value) => new TextEncoder().encode(value).byteLength <= max, "payload too large");

export const roleSchema = z.enum(["owner", "editor", "viewer"]);

export const operationSchema = z.object({
  id: z.string().uuid(),
  documentId: z.string().min(3).max(80),
  tenantId: z.string().min(3).max(80),
  actorId: z.string().min(3).max(80),
  actorName: z.string().min(1).max(80),
  actorRole: roleSchema,
  baseRevision: z.number().int().nonnegative(),
  baseContent: safeString(maxDocumentBytes),
  content: safeString(maxDocumentBytes),
  clientSeq: z.number().int().nonnegative().max(1_000_000),
  lamport: z.number().int().nonnegative().max(1_000_000),
  createdAt: z.string().datetime()
});

export const syncPayloadSchema = z.object({
  documentId: z.string().min(3).max(80),
  operations: z.array(operationSchema).max(maxBatchOperations)
});

export const versionPayloadSchema = z.object({
  documentId: z.string().min(3).max(80),
  label: z.string().min(1).max(80),
  content: safeString(maxDocumentBytes),
  revision: z.number().int().nonnegative()
});

export const restorePayloadSchema = z.object({
  documentId: z.string().min(3).max(80),
  versionId: z.string().min(3).max(120)
});
