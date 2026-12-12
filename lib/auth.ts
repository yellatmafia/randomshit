import { cookies } from "next/headers";
import crypto from "node:crypto";

const COOKIE = "nh_admin";

function secret() {
  return process.env.ADMIN_PASSWORD || "";
}

function sessionValue() {
  return crypto.createHmac("sha256", secret()).update("ngu-hanh-admin-v1").digest("hex");
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export function checkPassword(input: string) {
  return secret().length > 0 && safeEqual(input, secret());
}

export async function isAdmin() {
  if (!secret()) return false;
  const value = (await cookies()).get(COOKIE)?.value;
  return !!value && safeEqual(value, sessionValue());
}

export async function startAdminSession() {
  (await cookies()).set(COOKIE, sessionValue(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function endAdminSession() {
  (await cookies()).delete(COOKIE);
}
