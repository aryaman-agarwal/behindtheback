import { get, put } from "@vercel/blob";
import type { CardRenderer, PhotoRef, ShareCards } from "@/scan/types";
import { CARD_FORMATS, renderShareCard, type CardFormat } from "./card";

export const cardPath = (revealId: string, format: CardFormat) => `cards/${revealId}/${format}.png`;
export const cardUrl = (revealId: string, format: CardFormat) => `/r/${revealId}/card/${format}`;

/** Renders both Share Cards and keeps them for good (privately in Blob, served through /r/[id]/card/[format]). */
export function blobCardRenderer(loadPhoto: (ref: PhotoRef) => Promise<{ mimeType: string; base64: string }>): CardRenderer {
  return {
    async render(reveal, frontPhoto): Promise<ShareCards> {
      const photo = frontPhoto ? await loadPhoto(frontPhoto).then((p) => `data:${p.mimeType};base64,${p.base64}`).catch(() => undefined) : undefined;
      await Promise.all(
        CARD_FORMATS.map(async (format) => {
          const png = await renderShareCard(reveal, format, photo);
          await put(cardPath(reveal.id, format), Buffer.from(png), { access: "private", contentType: "image/png", addRandomSuffix: false, allowOverwrite: true });
        }),
      );
      return { portraitUrl: cardUrl(reveal.id, "portrait"), storyUrl: cardUrl(reveal.id, "story") };
    },
  };
}

export async function storedCard(revealId: string, format: CardFormat): Promise<ReadableStream<Uint8Array> | null> {
  const result = await get(cardPath(revealId, format), { access: "private" }).catch(() => null);
  return result?.stream ?? null;
}
