import { NextRequest, NextResponse } from "next/server";
import { roleSchema } from "@/lib/validation";
import { getSession, setSessionCookie } from "@/server/auth";

export async function GET() {
  return NextResponse.json(await getSession());
}

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const role = roleSchema.parse(body.role ?? "owner");
  const session = await setSessionCookie(role);
  return NextResponse.json(session);
}
