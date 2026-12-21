import type { Budget, Priority } from "./recommend";

/** Day one of the paper. The masthead's edition number counts from here. */
export const LAUNCH_DATE = "2026-12-20";

/** A blended price (3 in : 1 out) under this, in USD per 1M tokens, is marked as a good price. */
export const GOOD_BLENDED_PRICE = 1;

/** What the finder shows before the reader chooses anything. */
export const FINDER_DEFAULTS: { task: string; priority: Priority; budget: Budget } = {
  task: "refactoring",
  priority: "quality",
  // Most readers already pay for a $20 plan, and every task has three contenders there.
  budget: "under-20",
};

export const ARTIFICIAL_ANALYSIS_URL = "https://artificialanalysis.ai/";
