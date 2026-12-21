import { track } from "@vercel/analytics";

/**
 * Custom events. Vercel Web Analytics counts these on Pro only, so they are
 * off unless NEXT_PUBLIC_ANALYTICS_EVENTS=1. Page views work on Hobby
 * (50,000 events a month, page views and events together). Pro allows two
 * properties per event, so none of these sends more.
 */
const EVENTS_ON = process.env.NEXT_PUBLIC_ANALYTICS_EVENTS === "1";

type Events = {
  "Finder change": { field: "task" | "priority" | "budget"; value: string };
  "See outputs": { task: string };
  "Compare add": { model: string };
};

export function trackEvent<K extends keyof Events>(name: K, properties: Events[K]): void {
  if (EVENTS_ON) track(name, properties);
}
