/** Whole percentages from 1% up, one decimal below 1% ("0.4%") and just under 100% ("99.6%", never a false "100%"). */
export function formatPercent(p: number): string {
  if (p >= 99.5 && p < 100) return `${Math.floor(p * 10) / 10}%`;
  return p >= 1 ? `${Math.round(p)}%` : `${Math.round(p * 10) / 10}%`;
}

/** Counts like "3.5" or "12", never "3.50". */
export function formatCount(n: number): string {
  return n >= 10 ? String(Math.round(n)) : String(Math.round(n * 10) / 10);
}
