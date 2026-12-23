/** Phones make photos of twelve megapixels, lying on their side. The rest of the app wants them small and upright. */

export const LONGEST = 1600;
/** What the actors are cut out of. Larger pictures would fill the memory of older phones. */
const LONGEST_KEPT = 2600;
const MOST_BYTES = 500_000;

export interface Prepared {
  /** Upright, at most 1600 pixels: this is uploaded. */
  jpeg: Blob;
  /** Upright and sharp: this stays here, and the actors are cut out of it. */
  full: HTMLCanvasElement;
  width: number;
  height: number;
}

/** A sentence for the visitor. */
export class PhotoError extends Error {}

export function fit(width: number, height: number, longest: number): { width: number; height: number } {
  const k = Math.min(1, longest / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) };
}

export async function preparePhoto(file: Blob): Promise<Prepared> {
  const picture = await open(file);
  try {
    // An <img> is turned by its EXIF tag in every browser, also when it is drawn; ImageBitmaps are not in older Safaris.
    const { naturalWidth: w, naturalHeight: h } = picture;
    if (Math.min(w, h) < 200) throw new PhotoError('This picture is very small. Please take a new photo of your table.');
    const full = drawn(picture, fit(w, h, LONGEST_KEPT));
    const small = drawn(full, fit(w, h, LONGEST));
    return { jpeg: await squeezed(small), full, width: small.width, height: small.height };
  } finally {
    URL.revokeObjectURL(picture.src);
  }
}

async function open(file: Blob): Promise<HTMLImageElement> {
  const picture = new Image();
  picture.src = URL.createObjectURL(file);
  try {
    await picture.decode();
    return picture;
  } catch {
    URL.revokeObjectURL(picture.src);
    throw new PhotoError(
      /hei[cf]/i.test(`${file.type} ${(file as File).name ?? ''}`)
        ? 'This browser cannot open HEIC photos. Take a new photo here, or send a JPEG.'
        : 'I cannot open this file as a photo. Please pick another one.',
    );
  }
}

function drawn(from: CanvasImageSource, { width, height }: { width: number; height: number }): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width, height });
  const ink = canvas.getContext('2d');
  if (!ink) throw new PhotoError('This phone has no room left for a photo. Close some tabs and try again.');
  ink.imageSmoothingQuality = 'high';
  ink.drawImage(from, 0, 0, width, height);
  return canvas;
}

/** Lowers the quality until it is quick to send. */
async function squeezed(canvas: HTMLCanvasElement): Promise<Blob> {
  let best: Blob | null = null;
  for (const quality of [0.85, 0.75, 0.62, 0.5]) {
    best = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', quality));
    if (best && best.size <= MOST_BYTES) break;
  }
  if (!best) throw new PhotoError('This phone could not save the photo. Please try again.');
  return best;
}

/** For the test with the eight turns (e2e/photo.spec.ts), which needs a real browser. Only on the machine of a builder. */
declare global {
  interface Window { preparePhoto?: typeof preparePhoto }
}
