import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Material } from "@/scan/types";

const cache = new Map<Material, Promise<string>>();

/** A material's photoreal texture as a data URL, for images drawn on the server (Share Cards, link previews). */
export function textureDataUrl(material: Material): Promise<string> {
  let url = cache.get(material);
  if (!url) {
    url = readFile(join(process.cwd(), "public/textures", `${material}.jpg`)).then((b) => `data:image/jpeg;base64,${b.toString("base64")}`);
    cache.set(material, url);
  }
  return url;
}

export async function layerTextures(materials: Material[]): Promise<string[]> {
  return Promise.all(materials.map(textureDataUrl));
}
