import "server-only";
import { cookies } from "next/headers";

const COOKIE_NAME = "pin11_participant";

export type ParticipantAccess = { registrationNumber: string; email: string; token: string };

export async function setParticipantAccess(access: ParticipantAccess) {
  const store = await cookies();
  store.set(COOKIE_NAME, Buffer.from(JSON.stringify(access)).toString("base64url"), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 30,
    path: "/",
  });
}

export async function getParticipantAccess(): Promise<ParticipantAccess | null> {
  const value = (await cookies()).get(COOKIE_NAME)?.value;
  if (!value) return null;
  try {
    const parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
    if (!parsed.registrationNumber || !parsed.email || !parsed.token) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function clearParticipantAccess() {
  (await cookies()).delete(COOKIE_NAME);
}
