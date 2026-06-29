import { NextRequest, NextResponse } from "next/server";
import { canEdit } from "@/lib/authz";
import { stableHash } from "@/lib/hash";
import { versionPayloadSchema } from "@/lib/validation";
import { getSession } from "@/server/auth";
import { createVersion, getDocument, listVersions } from "@/server/repository";

export async function POST(request: NextRequest) {
  const session = await getSession();
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 350_000) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  }

  if (!canEdit(session.role)) {
    return NextResponse.json({ error: "Viewers cannot create shared snapshots." }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const payload = versionPayloadSchema.safeParse(body);
  if (!payload.success) {
    return NextResponse.json({ error: "Invalid version payload", issues: payload.error.flatten() }, { status: 400 });
  }

  const document = await getDocument(payload.data.documentId);
  if (!document || document.tenantId !== session.tenantId) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  const version = await createVersion({
    id: crypto.randomUUID(),
    documentId: document.id,
    tenantId: document.tenantId,
    authorId: session.userId,
    authorName: session.name,
    label: payload.data.label,
    content: payload.data.content,
    revision: payload.data.revision,
    hash: stableHash(payload.data.content),
    createdAt: new Date().toISOString()
  });

  return NextResponse.json({ version, versions: await listVersions(document.id) });
}
