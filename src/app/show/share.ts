import type { Poster } from './poster';

const W = 1080, H = 1350;

/** Film poster and address, handed to the phone's own share sheet; where there is none it is saved as a file. */
export async function sharePoster(poster: Poster | null, title: string, question: string): Promise<void> {
  const picture = await draw(poster, title, question);
  const file = new File([picture], `${title.replace(/[^\w ]/g, '').trim() || 'Object Lesson'}.jpg`, { type: 'image/jpeg' });
  const what = { files: [file], title, text: `${question} Our table played the answer.` };
  if (navigator.canShare?.(what)) {
    await navigator.share(what).catch((e: Error) => {
      if (e.name !== 'AbortError') throw e; // somebody changed their mind
    });
    return;
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}

async function draw(poster: Poster | null, title: string, question: string): Promise<Blob> {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, { width: W, height: H });
  const g = canvas.getContext('2d')!;
  await Promise.all(['100px Shrikhand', '40px "Lilita One"', '60px "Gochi Hand"'].map((f) => document.fonts.load(f)));
  const ground = g.createRadialGradient(W / 2, 200, 100, W / 2, 500, 1100);
  ground.addColorStop(0, '#8a1d42');
  ground.addColorStop(1, '#2a0715');
  g.fillStyle = ground;
  g.fillRect(0, 0, W, H);
  const from = poster?.picture ?? (await picture('/pictures/film-detective.webp'));
  const frame = { x: 50, y: 50, w: W - 100, h: poster?.titled ? 1010 : 800 };
  const k = Math.max(frame.w / from.width, frame.h / from.height), sw = frame.w / k, sh = frame.h / k;
  g.fillStyle = '#fffaf0';
  g.fillRect(frame.x - 12, frame.y - 12, frame.w + 24, frame.h + 24);
  g.drawImage(from, (from.width - sw) / 2, (from.height - sh) / 2, sw, sh, frame.x, frame.y, frame.w, frame.h);
  g.textAlign = 'center';
  if (!poster?.titled) write(g, title, 110, 'Shrikhand', '#ffd23f', frame.h + 150, 2);
  write(g, question, 72, '"Gochi Hand"', '#ffe3ea', poster?.titled ? frame.h + 145 : 1165, 2);
  write(g, `Object Lesson   ${location.host}`, 34, '"Lilita One"', '#fffaf0', 1305, 1);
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
