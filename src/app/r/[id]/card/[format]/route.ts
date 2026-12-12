import { getReveal } from "@/reveal/get-reveal";
import { CARD_FORMATS, renderShareCard, type CardFormat } from "@/share-card/card";
import { storedCard } from "@/share-card/card-store";

/** A Reveal's Share Card. Scanned Reveals serve the card made with the shopper's photo; otherwise it's drawn now. */
export async function GET(request: Request, { params }: RouteContext<"/r/[id]/card/[format]">) {
  const { id, format } = await params;
  if (!CARD_FORMATS.includes(format as CardFormat)) return new Response("Not found", { status: 404 });
  const reveal = await getReveal(id);
  if (!reveal) return new Response("Not found", { status: 404 });

  const stored = reveal.shareCards ? await storedCard(id, format as CardFormat) : null;
  const body = stored ?? (await renderShareCard(reveal, format as CardFormat));
  const headers = new Headers({
    "Content-Type": "image/png",
    "Cache-Control": "public, max-age=31536000, immutable", // Reveals never change
  });
  if (new URL(request.url).searchParams.has("download")) {
    headers.set("Content-Disposition", `attachment; filename="behind-the-back-${id}-${format}.png"`);
  }
  return new Response(body as BodyInit, { headers });
}
