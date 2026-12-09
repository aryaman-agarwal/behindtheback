# Spec: Milestone 1: Showcase + Scan, end to end

## Problem Statement

People buy packaged food without any real sense of what it's made of. Labels list ingredients in order of weight but almost never give percentages. Nutrition panels give grams per serving, which nobody can picture, and servings are often unrealistically small. As a result, a tube of crisps that is a third oil, or a hazelnut spread that is barely hazelnut, looks no different from real food until someone does the maths and draws it. When that maths and drawing does happen (as in the "IT'S ONLY ___" posts), people find it striking and share it widely. But it's made by hand, one product at a time, and nobody can do it for the product in their own hand.

## Solution

A mobile-first web app. You photograph a food label and get back a **Reveal**: a shareable page whose main visual is a photoreal container, shaped like the product's packaging and filled in layers. Each layer shows an ingredient's estimated share by weight. Next to it are the **Real Food Twin** (the whole food the pack promises), **Familiar Comparisons** (teaspoons of sugar, tablespoons of oil, bananas' worth of energy) and a short, witty summary that states facts and gives no health grade. While the Scan is processing, the container fills up layer by layer. Every Reveal comes with a ready-to-post **Share Card** in feed and story sizes. Before anyone scans, the home page shows hand-checked **Showcase Products**, so the app impresses from the first visit.

## User Stories

### Discovering and viewing
1. As a curious scroller, I want a shared Reveal link to open instantly in my mobile browser with no install or sign-in, so that I see the breakdown the moment I tap it.
2. As a curious scroller, I want a pasted Reveal link to show a rich preview (image and punchline) on X, WhatsApp and iMessage, so that I'm tempted to open it.
3. As a first-time visitor, I want the home page to show a grid of Showcase Products, so that I understand what the app does without scanning anything.
4. As a first-time visitor, I want to open any Showcase Product's Reveal, so that I can explore a polished example.
5. As a viewer, I want the main visual to be a layered container shaped like the product's packaging, so that I recognise the product and grasp its makeup at a glance.
6. As a viewer, I want each layer labelled with its ingredient and percentage, so that I know exactly what I'm looking at.
7. As a viewer, I want each layer to look like its ingredient (oil looks like oil, flakes look like flakes), so that the visual feels real and memorable.
8. As a viewer, I want an "estimated" badge on the breakdown, so that I know the percentages are inferred and not declared.
9. As a sceptical viewer, I want to open a "how we estimated this" panel, so that I can see which label facts (ingredient order, declared percentages, nutrient totals) each share comes from.
10. As a sceptical viewer, I want to see when an estimate has lower confidence, so that I can weigh it accordingly.
11. As a viewer, I want to see the Real Food Twin beside the product, so that I can compare the processed food with what it claims to be.
12. As a viewer, I want the twin to highlight the promised ingredient's actual share (for example "13% hazelnuts"), so that I see the gap between the packaging and the reality.
13. As a viewer, I want to swipe to a stacked bar view, so that I can compare shares precisely.
14. As a viewer, I want to swipe to a Familiar Comparisons grid, so that sugar, salt, fat and energy are shown as everyday things.
15. As a viewer, I want sugar and salt shown in teaspoons and fat in tablespoons of oil or butter pats, so that I can picture the amounts in any country.
16. As a viewer, I want energy shown as whole-food equivalents (for example, bananas), so that calories feel concrete.
17. As a viewer, I want amounts for the whole pack by default, so that I see what I'd actually eat.
18. As a viewer, I want a toggle to switch to per serving, so that I can relate the numbers to the label.
19. As a viewer, I want a short, witty plain-language summary, so that I get the point in one read.
20. As a viewer, I want the summary to state facts and not grade the food, so that I can make up my own mind.
21. As a viewer, I want a clear "Scan your own" action on every Reveal, so that I can try it on my own products.

### Scanning
22. As a scanner, I want to start a Scan from the home page or any Reveal, so that trying it takes no effort.
23. As a scanner, I want to be guided to photograph the ingredients list first, so that I capture the one required input.
24. As a scanner, I want an optional step to photograph the nutrition panel, so that my estimate is more accurate.
25. As a scanner, I want an optional step to photograph the front of the pack, so that my Share Card shows the real product.
26. As a scanner, I want to skip the optional steps, so that I can get a Reveal quickly.
27. As a scanner, I want to use my phone's camera directly in the browser, so that I don't need to install an app.
28. As a desktop user, I want to upload label photos from my files, so that I can use the app without a phone.
29. As a privacy-conscious scanner, I want location and other photo metadata removed before upload, so that my whereabouts never leave my device.
30. As a scanner on mobile data, I want photos shrunk before upload, so that the Scan starts fast.
31. As a scanner, I want to watch the container fill layer by layer as each ingredient is worked out, so that the wait feels like part of the reveal.
32. As a scanner, I want the punchline to appear when the fill-up finishes, so that the result lands with impact.
33. As a scanner, I want my Scan to keep going if my phone locks or I switch apps, so that I don't lose it.
34. As a scanner, I want to come back to an in-progress Scan and see where it's got to, so that interruptions don't cost me a retry.
35. As a scanner with a blurry or unreadable photo, I want a specific reason and a prompt to retake it, so that I know how to fix it.
36. As a scanner who photographed something that isn't a food label, I want to be told so, so that I don't wait for a nonsense result.
37. As a scanner with a label in another language, I want it read and translated automatically, so that the app works on products from any country.
38. As a scanner whose label contradicts itself, I want a Reveal with lower confidence rather than an error, so that I still get a result.
39. As a scanner, I want a usable summary even if the witty write-up fails, so that a minor failure doesn't spoil the Reveal.
40. As a scanner, I want my finished Reveal to have its own permanent link, so that I can share it and come back to it later.

### Sharing
41. As a sharer, I want to download a Share Card in 4:5, so that I can post it to my feed.
42. As a sharer, I want to download a Share Card in 9:16, so that I can post it to Stories, Reels or TikTok.
43. As a sharer, I want the Share Card to show my own photo of the product beside the layered container, so that it looks authentic.
44. As a sharer without a front-of-pack photo, I want an illustrated package in its place, so that I still get a good card.
45. As a sharer, I want the card to include the "IT'S ONLY ___" punchline and the Real Food Twin, so that it tells the story without needing a caption.
46. As a sharer, I want to share the Reveal link with my phone's share sheet, so that I can post it in one tap.
47. As someone who shared a link months ago, I want it to keep working, so that my post never leads to a dead page.

### Limits and fairness
48. As a heavy user, I want to be told clearly when I've reached the daily Scan limit, so that I know when I can scan again.
49. As any visitor, I want to keep browsing the Showcase and existing Reveals when Scanning is unavailable, so that the app is still worth visiting.
50. As a visitor when the global daily cap is reached, I want a friendly "come back tomorrow" message, so that it doesn't look like the app is broken.

### Operating the app
51. As the owner, I want a global daily cap on vision-model spend, so that going viral can't run up an unbounded bill.
52. As the owner, I want limits per device and per IP, so that one person can't drain the shared budget.
53. As the owner, I want raw photos deleted as soon as a Scan finishes, so that we keep no personal images.
54. As the owner, I want photos from crashed Scans swept away automatically, so that nothing lingers by accident.
55. As the owner, I want step timings and failures logged, so that I can find slow or broken steps.
56. As the owner, I want each pipeline step to retry automatically, so that brief model or network errors don't fail a Scan.
57. As the owner, I want to add a Showcase Product by checking in a hand-reviewed record, so that curating the showcase needs no admin tool.
58. As the owner, I want the Showcase fixtures to act as tests for the pipeline, so that I know when a change makes the estimates worse.
59. As the owner, I want the card renderer to work behind a switch, so that I can try live per-Scan image generation without a rewrite.

## Implementation Decisions

**Architecture**
- Next.js (App Router, TypeScript) on Vercel. Mobile-first PWA, with desktop photo upload as a fallback.
- No product database (ADR 0001). Each Scan is processed fresh. Only Reveals and Share Card images are kept, forever.
- Scans run as async durable jobs on Vercel Workflow, and the client polls for progress (ADR 0003).
- Storage: Upstash Redis for Scan progress, Reveal records and rate-limit counters. Vercel Blob for Share Card images (public) and raw photos (private and temporary).
- Vision and language model: Gemini. A stronger model handles Read and a faster model handles Narrate. Exact versions are chosen at build time.

**Modules**
- **Scan Processor (the deep module):** one entry point that takes a Scan's photos and returns either a Reveal or a retake reason, reporting progress after each step. Internally it runs Read → Solve → Narrate → Render. External effects come in through adapters:
  - *Label Reader*: photos in; structured label data or a retake reason out.
  - *Narrator*: Ingredient Breakdown and facts in; summary text out.
  - *Card Renderer*: Reveal data and an optional product photo in; Share Card images (4:5 and 9:16) out.
  - *Reveal Store*: saves Reveals and Scan progress.
  - *Photo Store*: reads and deletes temporary photos.
  Production adapters wrap Gemini, the pre-made-texture renderer, Redis and Blob. Tests use fakes.
- **Solver** (inside the processor): pure and deterministic. Inputs: ingredients in label order, declared percentages, Nutrient Profile totals, and reference composition for each ingredient. Output: shares that sum to 100%, keep the label order, match declared percentages and stay consistent with the nutrient totals. Each share has an explanation and a confidence level. If no exact fit exists, it relaxes the limits and lowers the confidence; it never fails.
- **Familiar Comparisons** (inside the processor): deterministic conversion of the Nutrient Profile into kitchen units (teaspoons, tablespoons, butter pats) and whole-food equivalents, for the whole pack and per serving.
- **Real Food Twin selection:** proposed by Read using a fixed rule: the main promised ingredient first, then the homemade version, and no twin only as a last resort.
- **Thin shells around the processor:** the Workflow definition (one step per stage, two retries each), the route handlers (create a Scan and get upload slots, start it, get its progress), the Reveal page, Share Card download, Open Graph image, and the scheduled photo sweep.

**API contracts (shape)**
- Create Scan → returns a Scan id and direct-upload slots for up to three photos (ingredients, nutrition, front).
- Start Scan → starts the Workflow, after checking rate limits and the spend cap.
- Get Scan progress → returns the state (`reading | solving | narrating | rendering | done | needs_retake | failed`), the layers solved so far, a retake reason if there is one, and the Reveal id when done.
- A Reveal is addressed by an unguessable id. Showcase Reveals are loaded from checked-in records; user Reveals from the Reveal Store.

**Rules**
- Whole pack is the default amount basis; per serving is a toggle.
- The summary is witty and factual. No health grades or scores anywhere.
- Raw photos are resized to about 2000px on the long edge with EXIF stripped on the device, kept privately, and deleted when the Scan ends. An hourly sweep removes anything older than 1 hour.
- Share Cards use the cropped front-of-pack photo or an illustrated package. Brand artwork is never recreated.
- Rate limits: 10 Scans per device per day, 30 per IP per day, plus a global daily cap on spend. Past any limit, Scanning is turned off but browsing still works.
- Failures degrade gracefully. Read failure → retake reason. Solver can't find an exact fit → relaxed limits, lower confidence. Narrate failure → template summary.
- Renderer v1 composes pre-made photoreal textures and container shapes in code. Live per-Scan generation sits behind a switch, pending the photoreal experiment.

## Testing Decisions

- **One seam: the Scan Processor.** Tests call its entry point with fake adapters and check only what it returns: the Reveal (shares, order, explanations, confidence, Familiar Comparisons, twin, summary) or the retake reason, plus the sequence of progress updates. Nothing below the seam (the solver, comparisons, prompt construction) is tested directly.
- **What a good test is:** it states an input a user could produce and the outcome they'd see. It survives refactoring the internals, and never checks private functions, call counts or intermediate structures.
- **Fixtures:** each Showcase Product has a recorded Label Reader output and a hand-checked expected Reveal. Tests check shares against agreed tolerances. The first fixtures are the reference set: Pringles, Ranch, Coffee-mate, Coke Zero, whole milk and potato.
- **Edge cases covered through the seam:**
  - a label whose declared percentages contradict its nutrient totals (expect relaxed limits and lower confidence)
  - an ingredients-only Scan (no nutrition panel)
  - a non-English label
  - an unreadable photo (expect a retake reason)
  - a Narrator failure (expect the template summary)
  - per-serving versus whole-pack comparisons
  - a product with no sensible twin
- **Not tested at this seam:** Gemini prompt quality (checked separately by running the real Label Reader against the Showcase photos and comparing with the fixtures, an evaluation run by hand), visual rendering quality, and the thin route and Workflow shells.
- **Prior art:** none yet. This is a new repo, and these will be its first tests.

## Out of Scope

- Any product database, search or "look it up without scanning" (ADR 0001).
- User accounts, scan history, profiles and contributions.
- AR or live in-aisle overlays.
- Personal intake tracking ("your week, as a container").
- Health grades, scores, traffic lights or dietary advice.
- Native iOS or Android apps.
- Barcode lookup.
- Live per-Scan image generation as the default (it stays behind a switch).
- The final public product name and brand identity.
- Analytics and growth tooling beyond basic logs.

## Further Notes

- Vocabulary follows `GLOSSARY.md`. Decisions are in `docs/adr/0001`–`0003`. The build order is in `docs/milestone-1.md`.
- Open items: the photoreal Render approach (decided by the experiment, recorded as an ADR if it's non-obvious), current Gemini model versions, the Showcase Product list (to come from the owner), and the public name before the Share Card watermark is final.
- The format was inspired by the "IT'S ONLY ___" posts collected in the product-idea task. Reference images are for inspiration only; no brand artwork is to be copied.
- Publish this spec to the GitHub tracker with the `ready-for-agent` label once `/setup-matt-pocock-skills` has been run.
