const LONG_EDGE = 2000;
const MAX_BYTES = 1.4 * 1024 * 1024; // three photos stay under the 4.5 MB request limit

/**
 * Shrink a photo to about 2000px on its long edge and re-encode it as JPEG on the device.
 * Re-encoding through a canvas drops all EXIF data (location, device), so none of it is ever uploaded.
 */
export async function resizePhoto(file: File): Promise<Blob> {
  const image = await decode(file);
  const scale = Math.min(1, LONG_EDGE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't process photos.");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  if ("close" in image) image.close();

  for (const quality of [0.85, 0.75, 0.62, 0.5]) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
    if (blob && blob.size <= MAX_BYTES) return blob;
  }
  throw new Error("That photo is too detailed to send. Try again a little further away.");
}

/** Decode with the photo's orientation applied, falling back to an <img> where createImageBitmap can't read the format. */
async function decode(file: File): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}
