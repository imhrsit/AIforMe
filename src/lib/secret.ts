import { createHash, timingSafeEqual } from "node:crypto";

/** Constant-time string comparison; hashing first makes the lengths equal. */
export function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

/**
 * Vercel Cron sends "Authorization: Bearer <CRON_SECRET>". Without a
 * configured secret, nothing is authorised.
 */
export function isCronAuthorised(header: string | null, secret: string | undefined): boolean {
  if (!secret || !header) return false;
  return safeEqual(header, `Bearer ${secret}`);
}
