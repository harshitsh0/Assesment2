import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { Role, UserSession } from "@/lib/types";
import { demoUsers } from "./seed";

const cookieName = "lf_session";

function secretKey() {
  return new TextEncoder().encode(process.env.AUTH_SECRET ?? "dev-secret-change-before-production-32b");
}

export async function createSessionToken(role: Role) {
  const session = demoUsers[role];
  return new SignJWT(session)
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(session.userId)
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(secretKey());
}

export async function setSessionCookie(role: Role) {
  const token = await createSessionToken(role);
  const cookieStore = await cookies();
  cookieStore.set(cookieName, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 8
  });
  return demoUsers[role];
}

export async function getSession(): Promise<UserSession> {
  const cookieStore = await cookies();
  const token = cookieStore.get(cookieName)?.value;
  if (!token) {
    return demoUsers.owner;
  }

  try {
    const verified = await jwtVerify(token, secretKey());
    return verified.payload as UserSession;
  } catch {
    cookieStore.delete(cookieName);
    return demoUsers.owner;
  }
}
