# 01: Plausible Range on every Estimate

**What to build:** Every Estimate in a Reveal carries its Plausible Range: the lowest and highest share the label's facts allow (list order, printed percentages within rounding, "less than" limits, nutrition panel within rounding; never typical recipes). "How we estimated this" shows each range. Main numbers are unchanged. See docs/specs/honest-confidence.md.

**Blocked by:** None (can start immediately).

**Status:** done

- [x] Every Estimate has a range with min ≤ share ≤ max, within 0–100
- [x] A declared ingredient's range stays within its printed rounding
- [x] Ranges use relaxed constraints when the label contradicted itself
- [x] "How we estimated this" shows each ingredient's range
- [x] Reveals saved without ranges still render
- [x] Tested through the Scan Processor; all Showcase Products still match
