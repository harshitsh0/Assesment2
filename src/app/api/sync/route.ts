import { NextRequest, NextResponse } from "next/server";
import { assertCanSync } from "@/lib/authz";
import { syncPayloadSchema } from "@/lib/validation";
import { getSession } from "@/server/auth";
import { applyOperations, listVersions } from "@/server/repository";

export async function POST(request: NextRequest) {
  const session = await getSession();
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > 350_000) {
    return NextResponse.json({ error: "Payload too large" }, { status: 413 });
  }

  try {
    assertCanSync(session.role);
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const payload = syncPayloadSchema.safeParse(body);
  if (!payload.success) {
    return NextResponse.json({ error: "Invalid sync payload", issues: payload.error.flatten() }, { status: 400 });
  }

  const scopedOperations = payload.data.operations.map((operation) => ({
    ...operation,
    tenantId: session.tenantId,
    actorId: session.userId,
    actorName: session.name,
    actorRole: session.role
  }));

  const result = await applyOperations(payload.data.documentId, scopedOperations);
  if (!result.document) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  if (result.document.tenantId !== session.tenantId) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({
    document: result.document,
    accepted: result.accepted,
    rejected: result.rejected,
    versions: await listVersions(result.document.id)
  });
}
