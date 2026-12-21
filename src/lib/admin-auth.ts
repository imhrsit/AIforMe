import "server-only";

import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { SESSION_COOKIE, verifySessionToken } from "./admin-session";

/** Server-side check for every admin page and action. Redirects to login when signed out. */
export async function requireAdmin(): Promise<void> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  // The expiry check reads the clock; io() keeps it out of prerendered shells.
  await io();
  if (!verifySessionToken(token, process.env.ADMIN_PASSWORD, Date.now())) redirect("/admin/login");
}
