import { expect, test } from '@playwright/test';
import type { Prepared } from '../src/app/photo';

/** The EXIF block of a phone: only the tag that says how the camera was held. */
function exif(turn: number): number[] {
  const tiff = [0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, turn, 0, 0, 0, 0, 0, 0];
  const body = [...'Exif'].map((c) => c.charCodeAt(0)).concat(0, 0, tiff);
  return [0xff, 0xe1, 0, body.length + 2, ...body];
}

/** Which corner of the stored picture shows up at the top left, top right, bottom right, bottom left of the upright one. */
const CORNERS: Record<number, string> = {
  1: 'red green blue yellow', 2: 'green red yellow blue', 3: 'blue yellow red green', 4: 'yellow blue green red',
  5: 'red yellow blue green', 6: 'yellow red green blue', 7: 'blue green red yellow', 8: 'green blue yellow red',
};

test('a photo comes out upright, small and as a JPEG, however the phone was held', async ({ page }) => {
  await page.goto('/how?photo');
  await page.waitForFunction(() => window.preparePhoto);
  for (const turn of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const found = await page.evaluate(async ({ tag }) => {
      const canvas = document.createElement('canvas');
      Object.assign(canvas, { width: 2400, height: 1800 });
      const g = canvas.getContext('2d')!;
      [['red', 0, 0], ['lime', 1200, 0], ['blue', 1200, 900], ['yellow', 0, 900]].forEach(([c, x, y]) => ((g.fillStyle = c as string), g.fillRect(+x!, +y!, 1200, 900)));
      const plain = new Uint8Array(await (await new Promise<Blob>((ok) => canvas.toBlob((b) => ok(b!), 'image/jpeg', 0.95))).arrayBuffer());
      const file = new Blob([plain.slice(0, 2), new Uint8Array(tag), plain.slice(2)], { type: 'image/jpeg' });
      const { jpeg, full, width, height }: Prepared = await window.preparePhoto!(file);
      const back = await createImageBitmap(jpeg);
      const look = document.createElement('canvas');
      Object.assign(look, { width, height });
      const l = look.getContext('2d')!;
      l.drawImage(back, 0, 0);
      const name = (x: number, y: number) => {
        const [r, gr, b] = l.getImageData(Math.floor(width * x), Math.floor(height * y), 1, 1).data;
        return r! > 128 ? (gr! > 128 ? 'yellow' : 'red') : b! > 128 ? 'blue' : 'green';
      };
      return { size: [width, height], full: [full.width, full.height], bitmap: [back.width, back.height], type: jpeg.type, bytes: jpeg.size, corners: [name(0.25, 0.25), name(0.75, 0.25), name(0.75, 0.75), name(0.25, 0.75)].join(' ') };
    }, { tag: exif(turn) });
    expect(found.corners, `turn ${turn}`).toBe(CORNERS[turn]);
    expect(found.size, `turn ${turn}`).toEqual(turn < 5 ? [1600, 1200] : [1200, 1600]);
    expect(found.bitmap).toEqual(found.size);
    expect(found.full).toEqual(turn < 5 ? [2400, 1800] : [1800, 2400]);
    expect(found.type).toBe('image/jpeg');
    expect(found.bytes).toBeLessThan(500_000);
  }
});

test('a file that is no photo gets a sentence and a next step', async ({ page }) => {
  await page.goto('/new');
  await page.getByLabel('Pick a photo you have').setInputFiles({ name: 'IMG_1.HEIC', mimeType: 'image/heic', buffer: Buffer.from('not a photo') });
  await expect(page.getByText('This browser cannot open HEIC photos.')).toBeVisible();
  await page.getByRole('button', { name: 'Use our table' }).click();
  await expect(page.getByText('8 things here can act')).toBeVisible();
});
