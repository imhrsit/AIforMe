/** Where a model stands across tasks. Pure. */

export type TaskRank = { taskSlug: string; taskName: string; rank: number; of: number };

/**
 * BEST FOR: tasks where the model ranks 1 to 3.
 * AVOID FOR: tasks where it is on a shortlist of four or more but in the
 * bottom third of it, so there are clearly better options.
 */
export function standing(ranks: TaskRank[]): { best: TaskRank[]; avoid: TaskRank[] } {
  const byRank = [...ranks].sort((a, b) => a.rank - b.rank || a.taskName.localeCompare(b.taskName));
  return {
    best: byRank.filter((r) => r.rank <= 3),
    avoid: byRank.filter((r) => r.rank > 3 && r.of >= 4 && r.rank > Math.ceil((2 * r.of) / 3)),
  };
}
