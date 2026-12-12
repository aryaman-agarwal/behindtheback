# Milestone 1: Showcase + Scan, end to end

**Goal:** someone opens a shared link and sees a beautiful Reveal. They tap "Scan your own", photograph a label, watch the container fill up, and get their own Reveal and Share Card.

Terms follow `GLOSSARY.md`. Decisions are recorded in `docs/adr/`.

## Build order

The slices are ordered so each one can be shown working before the next starts. Slice 3 is an experiment that runs alongside the others.

### 1. Scaffold
- Next.js (App Router, TypeScript), deployed to Vercel from day one.
- Upstash Redis and Vercel Blob connected through the Vercel marketplace. Gemini API key in env.
- **Done when:** a "hello" page is live on a Vercel URL, and a route handler can write to and read from Redis and Blob.

### 2. Domain model + solver (test-first)
- Types: Product, Ingredient Breakdown, Estimate (share + how it was reached + confidence), Nutrient Profile, Familiar Comparison, Real Food Twin, Reveal.
- **Solver** (pure TypeScript, no I/O). Inputs: ingredients in label order, declared %, nutrient totals, reference composition for each ingredient. Output: shares that sum to 100%, keep the label order, match declared % and stay consistent with the nutrient totals, plus an explanation for each share. If no exact fit exists, it relaxes the limits and lowers the confidence.
- **Familiar Comparisons** (deterministic): sugar and salt in teaspoons, fat in tablespoons of oil or butter pats, energy in whole foods (bananas and so on). Computed for the whole pack and per serving.
- **Fixtures:** hand-checked inputs and expected outputs for the reference set (Pringles, Ranch, Coffee-mate, Coke Zero, whole milk, potato).
- **Done when:** solver tests pass on every fixture within the agreed tolerance, including the cases where the label contradicts itself.

### 3. Photoreal experiment (alongside 2–4)
- Generate candidate textures with Gemini/Imagen: oil, water, carbonated water, potato flakes, starch or flour, sugar, milk, cream, and so on. Also clear container shapes: can glass, bottle, tube, tub, jar.
- Compose them in code to exact layer heights. Compare against generating a whole image from a layout sketch.
- **Done when:** we've decided on the Render approach and a v1 texture and container library is in the repo. Record the decision as an ADR if it's the non-obvious choice.

### 4. Reveal page (from Showcase JSON)
- `/r/[id]` renders a Reveal. Showcase Reveals are loaded from JSON in the repo, and user Reveals from Redis.
- Main visual: the layered container shaped like the product's packaging, with an "estimated" badge and a "how we estimated this" panel.
- Swipe views: stacked bar and a Familiar Comparisons grid. Toggle between whole pack (default) and per serving.
- Real Food Twin beside the product. Witty summary, no grade.
- Open Graph image so links preview well when shared.
- **Done when:** the reference-set Reveals look right on a phone and preview correctly when pasted into X or WhatsApp.

### 5. Share Card renderer
- Server-side PNG in 4:5 (default) and 9:16, built from the cropped front-of-pack photo (or an illustrated package if there isn't one), the container, the punchline, the Real Food Twin and a watermark.
- **Done when:** both sizes render for every Showcase Product and download from the Reveal page.

### 6. Scan capture (PWA)
- Guided capture: ingredients list (required), then nutrition panel (optional), then front of pack (optional). Uses the camera, with photo upload as a fallback on desktop.
- On the device: resize to about 2000px on the long edge, strip EXIF, upload straight to a private Blob path.
- PWA manifest and installable shell.
- **Done when:** photos from a real phone land in Blob at the right size with no EXIF.

### 7. Scan pipeline
- `POST /api/scans` takes the resized photos as form data (three photos stay under the 4.5 MB request limit), strips any remaining metadata, stores them in private Blob and returns `{ scanId }`. Starting the Scan triggers the Vercel Workflow:
  - **Read:** Gemini Pro with structured JSON output turns the photos into the solver's inputs, plus the Real Food Twin and product name. Translates if needed. If the photo is unreadable, it returns a retake reason.
  - **Solve:** the solver from slice 2.
  - **Narrate:** Gemini Flash writes the summary from the solved numbers. Falls back to a template.
  - **Render:** the Share Card from slice 5. Store it in Blob, write the Reveal to Redis, delete the raw photos.
- After each step, progress is written to Redis. `GET /api/scans/[id]` returns the progress, and the client polls it to drive the **fill-up animation**.
- Each step retries twice. Failures degrade gracefully, as set out in ADR 0003.
- **Done when:** a real Pringles photo becomes a Reveal within about 20 seconds, and Read's result for each Showcase Product's photos stays within tolerance of the hand-checked fixture.

### 8. Guardrails
- Upstash rate limits: 10 Scans per device per day, 30 per IP per day, and a global daily cap on Gemini spend. Past the cap, show a "come back tomorrow" screen that still lets people browse the Showcase.
- Hourly cron deletes Blob photos older than 1 hour.
- Basic logging of step timings and failures.
- **Done when:** hitting the limits shows the right screens, and photos left behind by a crashed job are removed.

### 9. Showcase + home
- You pick the Showcase Products. Each is processed, hand-checked and committed as JSON.
- Home page: a grid of Showcase Reveals and a "Scan your own" call to action.
- **Done when:** the home page alone gives the "wow" without anyone scanning.

## Open items
- Render approach: decided by slice 3.
- Exact Gemini model versions: check what's current at slice 7.
- Showcase Product list: you'll provide it for slice 9.
- Public product name: before the Share Card watermark is final.
