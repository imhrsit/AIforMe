/** Line diff for the outputs viewer. Pure. */

/**
 * Marks which lines of `a` and `b` are not part of their longest common
 * subsequence. Lines are compared with trailing whitespace ignored.
 */
export function diffLines(a: string[], b: string[]): { a: boolean[]; b: boolean[] } {
  const x = a.map((l) => l.trimEnd());
  const y = b.map((l) => l.trimEnd());
  const n = x.length;
  const m = y.length;
  // lcs[i][j] = LCS length of x[i..] and y[j..]
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] = x[i] === y[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const markA = new Array<boolean>(n).fill(true);
  const markB = new Array<boolean>(m).fill(true);
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (x[i] === y[j]) {
      markA[i] = false;
      markB[j] = false;
      i++;
      j++;
    } else if (lcs[i + 1][j] >= lcs[i][j + 1]) {
      i++;
    } else {
      j++;
    }
  }
  return { a: markA, b: markB };
}

const FENCE = /^(`{3,}|~{3,})[^\n]*\n([\s\S]*?)\n\1[ \t]*$/gm;

/**
 * The code in an output: the whole output for `code`, the contents of every
 * fenced block for markdown, or null when there is none.
 */
export function extractCode(output: string, format: string): string | null {
  if (format === "code") return output.replace(/\n$/, "");
  if (format !== "markdown" && format !== "text") return null;
  const blocks = [...output.matchAll(FENCE)].map((m) => m[2]);
  return blocks.length ? blocks.join("\n\n") : null;
}
