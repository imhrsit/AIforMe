/**
 * Signed admin session tokens: "v1.<expiry ms>.<HMAC-SHA256>". The key is
 * derived from ADMIN_PASSWORD, so changing the password signs everyone out.
 * Pure apart from the clock, which callers pass in.
 */
import { createHash, createHmac } from "node:crypto";

import { safeEqual } from "./secret";

export const SESSION_COOKIE = "aiforme_admin";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function key(password: string): Buffer {
  return createHash("sha256").update(`aiforme-admin-session|${password}`).digest();
}

function sign(payload: string, password: string): string {
  return createHmac("sha256", key(password)).update(payload).digest("base64url");
}

export function createSessionToken(password: string, now: number): string {
  const payload = `v1.${now + SESSION_TTL_MS}`;
  return `${payload}.${sign(payload, password)}`;
}

export function verifySessionToken(token: string | undefined, password: string | undefined, now: number): boolean {
  if (!token || !password) return false;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== "v1") return false;
  const expiry = Number(parts[1]);
  if (!Number.isFinite(expiry) || expiry <= now) return false;
  return safeEqual(parts[2], sign(`${parts[0]}.${parts[1]}`, password));
}

export function passwordMatches(attempt: string, password: string | undefined): boolean {
  if (!password) return false;
  return safeEqual(attempt, password);
}
