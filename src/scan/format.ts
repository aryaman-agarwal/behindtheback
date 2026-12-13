/** Whole percentages from 1% up, one decimal below 1% ("0.4%") and just under 100% ("99.6%", never a false "100%"). */
export function formatPercent(p: number): string {
  if (p >= 99.5 && p < 100) return `${Math.floor(p * 10) / 10}%`;
  return p >= 1 ? `${Math.round(p)}%` : `${Math.round(p * 10) / 10}%`;
}

/** Counts like "3.5" or "12", never "3.50". */
export function formatCount(n: number): string {
  return n >= 10 ? String(Math.round(n)) : String(Math.round(n * 10) / 10);
}

/** "The label allows 26–54%." for an Estimate's Plausible Range; null when there's nothing to add. */
export function rangeSentence(range: { min: number; max: number } | undefined, declared: boolean): string | null {
  if (!range || declared || range.max - range.min < 1) return null;
  return `The label allows anywhere from ${formatPercent(range.min)} to ${formatPercent(range.max)}.`;
}

/** A share as shown: "35%" when the label pins it down, "~43%" when it's approximate. */
export function formatShare(percent: number, precision?: string): string {
  return `${precision && precision !== "exact" ? "~" : ""}${formatPercent(percent)}`;
}
