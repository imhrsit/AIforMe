/** Which column wins a compare row. Pure. */

export type Better = "higher" | "lower";

/**
 * Indexes of the best values in a row. Nulls are ignored; ties all win. A
 * row with fewer than two values, or where every value is equal, has no
 * winner, so nothing gets a tick for being the only one measured.
 */
export function bestIndices(values: (number | null)[], better: Better): number[] {
  const present = values.flatMap((v, i) => (v === null || Number.isNaN(v) ? [] : [{ v, i }]));
  if (present.length < 2) return [];
  const target = better === "higher" ? Math.max(...present.map((p) => p.v)) : Math.min(...present.map((p) => p.v));
  if (present.every((p) => p.v === target)) return [];
  return present.filter((p) => p.v === target).map((p) => p.i);
}
