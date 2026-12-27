import { media } from '../../media';
import type { Poster } from './poster';

const W = 1080;

/**
 * Film poster and address, handed to the phone's own share sheet; where there is none it is saved as a file.
 * `film` is the way to the film itself, for one that stays; without it only the house is named.
 */
export async function sharePoster(poster: Poster | null, title: string, question: string, film = ''): Promise<void> {
  const picture = await draw(poster, title, question, film);
  await hand(new File([picture], `${nameOf(title)}.jpg`, { type: 'image/jpeg' }), title, question);
}
export const nameOf = (title: string): string => title.replace(/[^\w ]/g, '').trim() || 'Object Lesson';

/** To the share sheet of the phone, or into the folder with the downloads. */
export async function hand(file: File, title: string, question: string): Promise<void> {
  const what = { files: [file], title, text: `${question} Our table played the answer.` };
  if (!navigator.canShare?.(what)) return save(file);
  await navigator.share(what).catch((e: Error) => {
    if (e.name !== 'AbortError') throw e; // somebody changed their mind
  });
}
export function save(file: File): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

async function draw(poster: Poster | null, title: string, question: string, film: string): Promise<Blob> {
  const from = poster?.picture ?? (await picture(media('/pictures/film-detective.webp')));
  // The title card is seen whole. Of a tall one only the floor in front of the actors is left out.
  const tall = from.height > from.width, high = tall ? Math.min(from.height, from.width / 0.6) : from.height, wide = tall ? 900 : 1000;
  const frame = { x: (W - wide) / 2, y: 50, w: wide, h: (wide * high) / from.width }, under = frame.y + frame.h;
  const H = Math.round(under + (poster?.titled ? 360 : 500));
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width: W, height: H });
  const g = canvas.getContext('2d')!;
  await Promise.all(['100px Shrikhand', '40px "Lilita One"', '60px "Gochi Hand"'].map((f) => document.fonts.load(f)));
  const ground = g.createRadialGradient(W / 2, 200, 100, W / 2, 500, 1100);
  ground.addColorStop(0, '#8a1d42');
  ground.addColorStop(1, '#2a0715');
  g.fillStyle = ground;
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#fffaf0';
  g.fillRect(frame.x - 12, frame.y - 12, frame.w + 24, frame.h + 24);
  g.drawImage(from, 0, 0, from.width, high, frame.x, frame.y, frame.w, frame.h);
  g.textAlign = 'center';
  if (!poster?.titled) write(g, title, 110, 'Shrikhand', '#ffd23f', under + 115, 2);
  write(g, question, 92, '"Gochi Hand"', '#ffe3ea', H - 210, 2);
  write(g, `Object Lesson   ${location.host}${film}`, 34, '"Lilita One"', '#fffaf0', H - 52, 1);
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('no poster'))), 'image/jpeg', 0.9));
}

/** Centered around `y`, on at most `most` lines, as large as fits. */
function write(g: CanvasRenderingContext2D, words: string, size: number, font: string, colour: string, y: number, most: number) {
  let lines: string[] = [];
  for (; size > 20; size -= 4) {
    g.font = `${size}px ${font}`;
    lines = [''];
    for (const word of words.split(' ')) {
      const longer = `${lines.at(-1)} ${word}`.trim();
      if (g.measureText(longer).width > W - 130 && lines.at(-1)) lines.push(word);
      else lines[lines.length - 1] = longer;
    }
    if (lines.length <= most) break;
  }
  g.fillStyle = colour;
  lines.forEach((line, i) => g.fillText(line, W / 2, y + (i - (lines.length - 1) / 2) * size * 1.08 + size * 0.33));
}

function picture(url: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = url;
  return img.decode().then(() => img);
}
