/** Whole percentages from 1% up, one decimal below that ("0.4%"). */
export function formatPercent(p: number): string {
  return p >= 1 ? `${Math.round(p)}%` : `${Math.round(p * 10) / 10}%`;
}

/** Counts like "3.5" or "12", never "3.50". */
export function formatCount(n: number): string {
  return n >= 10 ? String(Math.round(n)) : String(Math.round(n * 10) / 10);
}
