import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/server/auth";
import { getDocument, listVersions } from "@/server/repository";

export async function GET(_request: NextRequest, context: { params: Promise<{ documentId: string }> }) {
  const session = await getSession();
  const { documentId } = await context.params;
  const document = await getDocument(documentId);

  if (!document || document.tenantId !== session.tenantId) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  const versions = await listVersions(document.id);
  return NextResponse.json({ document, versions, session });
}
