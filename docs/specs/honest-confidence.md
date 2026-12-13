# Spec: Honest confidence and Container Shapes

Status: ready-for-agent · Follows Milestone 1 (docs/specs/milestone-1.md) · Respects ADR 0001–0004

## Problem Statement

A Reveal states every ingredient's share as a single, confident number, even when the label can't support it. Scanning a photo of a Pringles label gave "Dried potatoes 43%" under a **high confidence** badge, with the reason "the label's carbohydrate comes mostly from this". But dried potato, corn flour, cornstarch and rice flour are all nearly pure starch: the nutrition panel pins down how much starch there is in total (about 63%), not how it divides. The 43/10/5/5 split came from typical-recipe guesses, and the hand-checked answer is closer to 33/13/11/7. A shopper, or anyone they share the Reveal with, can't tell which numbers the label proves and which are educated guesses, so the punchline can overclaim.

Separately, the container is one of a handful of generic outlines (glass, tube, bottle, jar), so a Reveal of a squat spread jar or a slim can doesn't look like the Product it describes.

## Solution

Every Estimate gets a **Plausible Range**: the lowest and highest share the label allows. The Reveal uses it to be honest:

- A tight share (within ±5 points) reads as a plain number: "35%".
- A wider share (up to ±15 points) reads as "~43%", with its range shown in "How we estimated this".
- When **Look-alike Ingredients** can't be told apart at all (range wider than ±15 points), they become one Layer, such as "Dried potatoes & starches 63%". That number is one the label really proves; the guessed split moves to "How we estimated this".
- The confidence badge is derived from the big Layers: high only when every Layer of 10% or more is tight.
- Reasons never claim more than the label proves.

The Label Reading also names a **Container Shape** from a fixed library of about 15 clear packaging shapes, so the Reveal can later be drawn in a container that resembles the real pack. The visual design of those shapes, and of the Reveal page, is deliberately left for a later UI discussion.

## User Stories

1. As a shopper, I want each share to tell me whether the label proves it or it's our best guess, so that I know how much to trust it.
2. As a shopper, I want shares the label pins down to appear as plain numbers, so that solid facts stay punchy.
3. As a shopper, I want shares that are partly guessed to appear with a "~", so that I can see at a glance they're approximate.
4. As a shopper, I want to see the lowest and highest plausible share for every ingredient in "How we estimated this", so that I understand the uncertainty behind each number.
5. As a shopper, I want ingredients the label truly can't separate to be shown as one Layer, so that the picture only shows numbers that can be defended.
6. As a shopper, I want a merged Layer to name its first ingredient and its family ("Dried potatoes & starches"), so that I still know what's in it.
7. As a shopper, I want to see the members of a merged Layer and our guessed split between them, so that no information is hidden.
8. As a shopper, I want the guessed split inside a merged Layer to be labelled as coming from typical recipes, so that I don't mistake it for a label fact.
9. As a shopper, I want small ingredients (under 5%) to keep their own place rather than vanish into a merged Layer, so that additives stay visible.
10. As a shopper, I want the confidence badge to say "high" only when every big Layer is pinned down by the label, so that "high" means something.
11. As a shopper, I want the badge to drop to "medium" when a big Layer is approximate or merged, so that I'm warned when the headline numbers are partly guessed.
12. As a shopper, I want the badge to drop to "medium" when no nutrition panel was photographed, so that I know the estimate is weaker.
13. As a shopper, I want the badge to be "low" when the label contradicted itself, so that I know something didn't add up.
14. As a shopper, I want reasons such as "the label's carbohydrate comes from this" only when it really does, so that explanations are trustworthy.
15. As a shopper, I want Look-alike Ingredients to be explained in plain words ("the label can't tell these apart: they have almost the same nutrition"), so that the "~" or merged Layer makes sense.
16. As a shopper, I want declared percentages (e.g. "hazelnuts 13%") to stay exact and tight, so that printed facts are never blurred.
17. As a shopper, I want the Real Food Twin's share to carry the same honesty (exact, "~" or part of a merged Layer), so that the comparison doesn't overclaim.
18. As a shopper, I want the summary to use only numbers the Reveal stands behind, so that the witty line never rests on a guess presented as fact.
19. As a sharer, I want Share Cards and link previews to show "~" on approximate shares, so that what I post is as honest as the page.
20. As a sharer, I want merged Layers to appear the same way on the Share Card as on the page, so that the picture is consistent everywhere.
21. As a shopper, I want the main number for each ingredient to stay the same as before, so that honesty doesn't make results jump around.
22. As a shopper, I want the container to resemble the shape of the Product's real packaging, so that the Reveal feels like it's about my product.
23. As a shopper, I want the container to never show the brand's logo or artwork, so that the Reveal is clearly an independent breakdown.
24. As a shopper scanning without a front-of-pack photo, I want a sensible shape for that kind of product (spread → squat jar, soda → can), so that the Reveal still looks right.
25. As a shopper, I want to know when the shape is a guess, so that I'm not misled about the packaging.
26. As a shopper, I want Layer heights to equal the shares by weight ("50% sugar" fills half), so that the picture reads the same as the numbers.
27. As the owner, I want Showcase Products to keep matching their hand-checked breakdowns, so that the first impression stays accurate.
28. As the owner, I want the label-photo check to report ranges and badges, so that I can see whether honesty improved on realistic photos.
29. As the owner, I want the cut-offs (±5, ±15, 5%, 10%) in one place, so that they can be tuned on the Showcase later.
30. As the owner, I want old Reveals saved before this change to keep displaying, so that shared links never break.

## Implementation Decisions

**Plausible Range (estimator)**
- The estimator computes, for each ingredient, the minimum and maximum share consistent with the label's hard facts: shares sum to 100, non-negative, non-increasing in label order (except "in any order" groups), declared percentages within half their last printed digit, "less than X%" limits, and each nutrition-panel value within its rounding tolerance (the same per-nutrient tolerances the fit already uses). Typical-recipe guesses are not used. One piece of general food knowledge is: additives (emulsifiers, flavourings, colours, preservatives, thickeners, sweeteners...) are at most 2% unless the label says otherwise; the Reader flags additives, with a name check as fallback. If that cap contradicts the label it is dropped. (Decided after the first ranges showed the Pringles emulsifier could in theory be 13%, making the oil look uncertain.)
- When the label's facts had to be relaxed (a contradiction), ranges are computed against the relaxed constraints, and the badge is low anyway.
- The point estimate is unchanged: the existing fit (nutrition plus typical-recipe prior) still sets the main number, which always lies inside its range.
- Ranges are reported to one decimal and stored on each Estimate as `range: { min, max }` (percent).

**Look-alike Ingredients**
- Two ingredients are look-alikes when their reference compositions are near-identical across the fitted nutrients. The similarity threshold is a named constant, tuned so that potato flakes, corn flour, cornstarch and rice flour group together, while sugar, oil and milk powder never group with starches.
- Look-alikes must be neighbours in label order (or in the same "any order" group) to merge, so a merged Layer is always a contiguous stretch of the list.

**Precision per Estimate** (all cut-offs are named constants in one place)
- `exact`: declared on the label, or range half-width ≤ 5 points → shown as "35%".
- `approximate`: range half-width ≤ 15 points → shown as "~43%".
- `unknowable`: wider than ±15 points → merged with its Look-alike Ingredients if it has any; otherwise shown as "~".
- Ingredients under 5% never merge.

**Layers**
- A merged Layer's share is the group's total, whose own range is computed the same way (usually tight, because the panel pins the group's nutrients). Its label is the first-listed member plus a family word derived from the shared Material: starches, sugars, oils, powders. Its Material is the members' common Material.
- The existing rules still apply after merging: up to five main Layers, and the rest grouped as "+ more".
- Layer heights stay proportional to share by weight.
- Each Layer carries its precision so every renderer (page, Share Card, link preview) shows "~" the same way.

**Confidence badge**
- High: every Layer ≥ 10% is exact.
- Medium: any Layer ≥ 10% is approximate or merged, or there's no nutrition panel.
- Low: anything on the label had to be relaxed.
- This replaces the current misfit-based rule; the misfit check remains only as an extra low trigger.

**Reasons and summary**
- Driver reasons ("the label's X comes mostly from this") are only given when the ingredient's range is tight.
- Look-alikes get a reason naming the others: "The label can't tell this apart from corn flour and cornstarch: they have almost the same nutrition."
- The guessed split inside a merged Layer is described as "estimated from typical recipes".
- Narration facts carry each Layer's precision. The Narrator is told to prefix approximate numbers with "about" or "~", never to state a guessed split as fact, and the template summary follows the same rule.
- The Real Food Twin's promised share follows its ingredient's precision.

**Container Shape**
- The Label Reading gains a `containerShape` field from a fixed library of about 15 values (for example: squat jar, tall jar, standard can, slim can, PET bottle, squeeze bottle, glass bottle, crisp tube, milk jug, carton, tub, pouch, bag, box, glass) and a flag saying whether it was seen in a photo or guessed from the product type.
- The existing `packaging` field remains for compatibility and is derived from the shape when missing.
- Unknown or missing values fall back to a shape guessed from the product type, then to "glass".

**Compatibility**
- Reveals saved before this change have no ranges, precision or shape. They are read as exact, with the shape derived from `packaging`, so old links keep working unchanged.

## Testing Decisions

- A good test sets up a Label Reading, runs a Scan through the Scan Processor with fake adapters, and checks the Reveal: Layer labels, shares, precision, ranges, badge and reasons. It never inspects solver internals.
- Seam 1 (main): the Scan Processor, as in the existing suite (prior art: the Scan Processor tests and the Showcase reference set).
  - Pringles (as hand-checked): the starches either merge into "Dried potatoes & starches" with a tight total or show "~"; the badge is medium; no driver reason claims carbohydrate for dried potatoes alone.
  - Nutella: declared shares stay exact; the badge stays high; no merging.
  - Coke Zero and whole milk: badge high; composition Layers unaffected.
  - Ranch and Coffee-mate: expected badges and no merging of unlike ingredients (oil never merges with water, sugar never with starch).
  - Every Estimate's main number lies inside its range; ranges never exceed 0–100; a declared ingredient's range is within its rounding.
  - An ingredients-only Scan (no panel) gives a medium badge.
  - A contradicting label gives a low badge.
  - Every Showcase Product still matches its hand-checked Layers within tolerance.
  - A Reveal without ranges (old shape) still renders as exact.
- Seam 2: the Label Reading parser (prior art: the existing adapter tests): valid shapes pass through; unknown shapes fall back by product type; `packaging` is derived when missing.
- The label-photo check (scripts/eval-label-photos.py) is extended to print each Layer's precision and range and the badge. It's a manual, paid check, not part of the test suite.

## Out of Scope

- The visual design: marble background, serif type, drawing the Container Shapes as photoreal glass, label placement (labels stay beside the container) and any light theme. Next UI discussion.
- Showing ranges directly on the container or Share Card (only "~" appears there).
- Improving the split between Look-alike Ingredients (e.g. recipe databases or front-of-pack claims).
- Real Food Twin accuracy for false "promised" claims.
- Grouping rules beyond what merging requires (top five Layers, "+ more").
- Layer heights by volume.

## Further Notes

- Found by the generated label-photo check (eval/label-photos): 5 of 6 Products were within tolerance; Pringles' starch split was the outlier, under a high badge.
- The cut-offs start at ±5 / ±15 points, 5% and 10%, and are expected to be tuned on the Showcase and label photos.
- Computing ranges means two small optimisation problems per ingredient (minimise and maximise its share under the label's constraints). With around 20 ingredients that's about 40 solves per Scan, cheap next to the Gemini read.
