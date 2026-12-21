"use client";

import { Analytics as VercelAnalytics, type BeforeSendEvent } from "@vercel/analytics/next";

/** The editor's own visits to /admin don't count against the monthly allowance. */
const dropAdmin = (event: BeforeSendEvent) => (new URL(event.url).pathname.startsWith("/admin") ? null : event);

/** Vercel Web Analytics: cookieless page views. Sends nothing until enabled on the Vercel project. */
export function Analytics() {
  return <VercelAnalytics beforeSend={dropAdmin} />;
}
