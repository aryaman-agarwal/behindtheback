# 4. Compose photoreal layers in code; don't generate whole images

Date: 2026-12-13

## Status

Accepted

## Context

The Reveal's main visual is a photoreal container filled in layers, each exactly as tall as an Ingredient's estimated share. Slice 3 tried two ways of making it with Gemini's image model (gemini-3-pro-image):

- **A. Compose in code.** Generate one full-frame texture per Material once (oil, water, sugar, salt, starch, protein, fibre, cocoa, dairy, nut, mineral, additive, mixed). The page draws the container and fills each layer with its texture, cropped to the exact height, plus edge shading and a glass highlight.
- **B. Generate the whole picture per Scan.** Send our layered container as a layout sketch and ask for a photoreal photo with the same layer boundaries.

B looked the most striking: a convincing studio shot that even kept our labels. But on Pringles it merged the 10% cornstarch and 6% rice flour into one white band, so the "6% rice flour" label pointed at nothing. Its other boundaries were off by 1–2 points.

## Decision

Use A. Layer heights are the product: a visual that is "about right" undermines every number next to it. A is also exact by construction, costs nothing per Scan, renders instantly (so the container can fill live while a Scan runs), looks the same every time, and works the same in the page, the Share Cards and the link previews.

## Consequences

- The texture library lives in `public/textures` (13 JPEGs at 480px, about 65 KB each). `scripts/generate-textures.py` regenerates it; every image is reviewed by eye before it's kept. Prompts must ask for a full-bleed material with no container, glass or surface line; otherwise the model draws a jar or stripes.
- One texture per Material, so different starches (potato flakes, corn flour) currently look alike; neighbouring layers of the same Material alternate shade. Finer textures (e.g. potato flakes) can be added as new Materials.
- Whole-image generation stays an option for a future "hero" image on Share Cards, but only with a check that its layer boundaries match the numbers.
