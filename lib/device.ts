import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";

// The audience has no account. Each phone keeps a random code, and with it the app counts one vote per phone.
// It does not say who the person is. If they clear cookies or open another browser, the app sees someone new.
const NAME = "device";
const SHAPE = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

// For pages: this phone's code, or null if it has not taken part yet.
export async function readDevice(): Promise<string | null> {
  const value = (await cookies()).get(NAME)?.value ?? "";
  return SHAPE.test(value) ? value : null;
}

// For actions: this phone's code. If it has none, it creates one.
export async function myDevice(): Promise<string> {
  const existing = await readDevice();
  if (existing) return existing;
  const fresh = randomUUID();
  (await cookies()).set(NAME, fresh, { httpOnly: true, sameSite: "lax", secure: process.env.VERCEL === "1", maxAge: 60 * 60 * 24 * 30, path: "/" });
  return fresh;
}
