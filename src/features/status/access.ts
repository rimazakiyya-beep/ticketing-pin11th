import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getServerEnv } from "@/config/env";

const COOKIE_NAME = "pin11_participant";

export type ParticipantAccess = { registrationNumber: string; email: string; token: string };

export async function setParticipantAccess(access: ParticipantAccess) {
  const store = await cookies();
  const payload = Buffer.from(JSON.stringify(access)).toString("base64url");
  store.set(COOKIE_NAME, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24,
    priority: "high",
    path: "/",
  });
}

export async function getParticipantAccess(): Promise<ParticipantAccess | null> {
  const value = (await cookies()).get(COOKIE_NAME)?.value;
  if (!value) return null;
  try {
    const [payload, signature, extra] = value.split(".");
    if (!payload || !signature || extra || !validSignature(payload, signature)) return null;
    const parsed: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!isParticipantAccess(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function clearParticipantAccess() {
  (await cookies()).delete(COOKIE_NAME);
}

function sign(payload: string) {
  return createHmac("sha256", getServerEnv().SUPABASE_SERVICE_ROLE_KEY).update(`participant-session:${payload}`).digest("base64url");
}

function validSignature(payload: string, signature: string) {
  const expected = Buffer.from(sign(payload));
  const actual = Buffer.from(signature);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function isParticipantAccess(value: unknown): value is ParticipantAccess {
  if (!value || typeof value !== "object") return false;
  const access = value as Record<string, unknown>;
  return typeof access.registrationNumber === "string" && access.registrationNumber.length <= 40
    && typeof access.email === "string" && access.email.length <= 254
    && typeof access.token === "string" && access.token.length >= 20 && access.token.length <= 128;
}
