import type { Thing } from '@shared/types';
import type { FilmKind } from '@shared/words';
import { type Ink, canvas, gold, inkOf, painted, rimmed, shade } from './canvas';
import type { PhotoSource } from './cut';
import { SHOW, LOUD, TEXT } from './fonts';
import { clamp } from './math';
import { snapshot } from './snapshot';

/** Everything with words on it: title, star cards, quotes, signs, stamps. Painted once, then hung up like any other paper. */

/** Breaks words into lines of about equal length. */
export function lines(g: Ink, text: string, width: number, most = 6): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && g.measureText(next).width > width) {
      out.push(line);
      line = word;
    } else line = next;
  }
  if (line) out.push(line);
  if (out.length > most) out.splice(most - 1, out.length, `${out[most - 1]!.replace(/[.,;]?$/, '')} …`);
  return out;
}
/** The largest size at which the text fits. */
export function fitFont(g: Ink, text: string, face: string, size: number, width: number): number {
  g.font = `${size}px ${face}`;
  const w = Math.max(...text.split('\n').map((l) => g.measureText(l).width));
  const s = Math.floor(size * Math.min(1, width / w));
  g.font = `${s}px ${face}`;
  return s;
}

type Mood = FilmKind | 'gentle';
const PALETTES: Record<Mood, { fills: [string, string][]; rim: string; edge: string }> = {
  soap: { fills: [['#e9ff8a', '#7bc423'], ['#ffc2dc', '#ff3f86']], rim: '#5a0a2c', edge: '#fffdf6' },
  detective: { fills: [['#fff3b0', '#ffc21f'], ['#ffe0ee', '#ff5f9c']], rim: '#0c1330', edge: '#fffdf6' },
  gentle: { fills: [['#fffaf0', '#f3e2c8'], ['#e8f1f8', '#b4cfe2']], rim: '#33475c', edge: '#33475c' },
};

/** The title of the film in one or two leaning lines. Every line is a picture of its own, so that they can come one by one. */
export function titleLines(title: string, kind: Mood): HTMLCanvasElement[] {
  const words = title.split(/\s+/);
  const cut = words.length < 2 ? 1 : words.reduce((best, _, i) => {
    const uneven = (k: number) => Math.abs(words.slice(0, k).join(' ').length - words.slice(k).join(' ').length - 1);
    return i && uneven(i) < uneven(best) ? i : best;
  }, 1);
  const parts = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')].filter(Boolean);
  return parts.map((text, i) => bigWords(text, kind, i));
}
/** Fat leaning letters like those of the title, in one line. */
export function bigWords(text: string, kind: Mood, i = 0): HTMLCanvasElement {
  const { fills, rim, edge } = PALETTES[kind];
  const c = canvas(1400, 380);
  const g = inkOf(c);
  const size = fitFont(g, text, SHOW, 270, 1240);
  g.translate(700, 200);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const stroke = (width: number, colour: string, dy = 0) => {
    g.lineWidth = width;
    g.strokeStyle = colour;
    g.strokeText(text, 0, dy);
  };
  stroke(size * 0.26, 'rgba(20,0,16,.35)', size * 0.09);
  stroke(size * 0.25, edge);
  stroke(size * 0.17, rim);
  stroke(size * 0.17, rim, size * 0.05);
  const [light, deep] = fills[i % fills.length]!;
  g.fillStyle = shade(g, [0, -size * 0.45, 0, size * 0.4], [[0, light], [0.45, light], [0.5, deep], [1, deep]]);
  g.fillText(text, 0, 0);
  g.globalAlpha = 0.5;
  g.lineWidth = 4;
  g.strokeStyle = '#ffffff';
  g.strokeText(text, -2, -4);
  g.globalAlpha = 1;
  return cropped(c);
}

export function ribbon(text: string, kind: FilmKind): HTMLCanvasElement {
  return cropped(painted(1500, 260, (g) => {
    fitFont(g, text, TEXT, 66, 1230);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // a strip of paper, because behind it there may be a neon sign or a wall full of photos
    const half = g.measureText(text).width / 2 + 46, notch = 30, ink = kind === 'soap' ? '#4d0a24' : '#0c1330';
    g.beginPath();
    for (const [x, y] of [[-half - notch, 78], [half + notch, 74], [half + 2, 128], [half + notch, 184], [-half - notch, 180], [-half - 2, 130]] as const) g.lineTo(750 + x, y);
    g.closePath();
    g.shadowColor = 'rgba(10, 4, 16, .55)';
    g.shadowBlur = 16;
    g.shadowOffsetY = 8;
    g.fillStyle = '#fff3da';
    g.fill();
    g.shadowColor = 'transparent';
    g.fillStyle = ink;
    g.fillText(text, 750, 134);
  }));
}

/** Who plays whom: "The teapot, as" / Inspector Pott / the detective, and how the teapot stood on the table. */
export function starText(as: string, name: string, part: string, kind: FilmKind, seen: { photo: PhotoSource; thing: Thing } | null): HTMLCanvasElement {
  const print = 300, high = seen ? 250 : 0;
  return cropped(painted(1100, 620 + high, (g) => {
    if (seen) {
      g.save();
      g.translate(550, print * 0.57);
      g.rotate(0.05);
      snapshot(g, seen.photo, seen.thing, print);
      g.restore();
      g.translate(0, high);
    }
    const { rim } = PALETTES[kind];
    g.lineJoin = 'round';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const outlined = (text: string, y: number, width: number, colour: string | CanvasGradient) => {
      g.lineWidth = width;
      g.strokeStyle = rim;
      g.strokeText(text, 550, y + 6);
      g.strokeText(text, 550, y);
      g.fillStyle = colour;
      g.fillText(text, 550, y);
    };
    fitFont(g, `${as}, as`, TEXT, 62, 900);
    outlined(`${as}, as`, 70, 20, '#fff6e6');
    const two = name.includes(' ') && name.length > 11 ? [name.slice(0, name.lastIndexOf(' ')), name.slice(name.lastIndexOf(' ') + 1)] : [name];
    const size = Math.min(...two.map((t) => fitFont(g, t, SHOW, two.length > 1 ? 148 : 170, 960)));
    g.font = `${size}px ${SHOW}`;
    two.forEach((t, i) => {
      const y = (two.length > 1 ? 188 : 230) + i * size * 1.02;
      outlined(t, y, size * 0.24, shade(g, [0, y - size * 0.45, 0, y + size * 0.4], [[0, '#fff3b0'], [0.5, '#ffd23f'], [1, '#ff9d1f']]));
    });
    if (!part) return;
    const y = 505;
    const s = fitFont(g, part, TEXT, 54, 820);
    const w = g.measureText(part).width + 70;
    g.fillStyle = 'rgba(30,0,20,.35)';
    g.fillRect(550 - w / 2 + 6, y - s * 0.85 + 10, w, s * 1.7);
    g.fillStyle = '#fffdf6';
    g.fillRect(550 - w / 2, y - s * 0.85, w, s * 1.7);
    g.fillStyle = '#3a0a20';
    g.fillText(part, 550, y + 4);
  }));
}

/** What `pin` puts up: the find in plain words and who found it. Word for word the source stands only where nobody has said it more simply. */
export function quoteCard({ words, say, quote, site }: { words: string; say: string; quote: string; site: string }, kind: FilmKind): HTMLCanvasElement {
  const inner = 620, plain = `700 46px ${TEXT}`, small = `40px ${TEXT}`;
  const probe = inkOf(canvas(8, 8));
  probe.font = plain;
  const told = say ? lines(probe, say, inner, 5) : [];
  probe.font = small;
  const text = quote && !say ? lines(probe, `“${quote.trim()}”`, inner, 7) : [];
  const h = 100 + (words ? 74 : 0) + told.length * 54 + text.length * 48 + (site ? 64 : 0);
  return rimmed(760, h + 40, (g) => {
    g.fillStyle = kind === 'soap' ? '#fff4dc' : '#fffdf6';
    g.fillRect(16, 30, 728, h - 10);
    g.fillStyle = 'rgba(160,110,50,.10)';
    for (let y = 60; y < h + 10; y += 60) g.fillRect(16, y, 728, 2);
    let y = 96;
    const write = (all: string[], font: string, colour: string, down: number) => {
      g.font = font;
      g.fillStyle = colour;
      for (const line of all) {
        g.fillText(line, 64, y);
        y += down;
      }
    };
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    if (words) {
      g.fillStyle = '#c4173f';
      fitFont(g, words.toUpperCase(), LOUD, 56, inner);
      g.fillText(words.toUpperCase(), 64, y);
      y += 74;
    }
    write(told, plain, '#2c1420', 54);
    write(text, small, '#2c1420', 48);
    if (site) write([site], `700 34px ${TEXT}`, '#8a5a34', 0);
    pin(g, 380, 36);
  }, 7);
}
function pin(g: Ink, x: number, y: number) {
  g.fillStyle = 'rgba(40,10,0,.35)';
  g.beginPath();
  g.arc(x + 5, y + 9, 19, 0, 7);
  g.fill();
  g.fillStyle = '#e01e3c';
  g.beginPath();
  g.arc(x, y, 19, 0, 7);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.7)';
  g.beginPath();
  g.arc(x - 6, y - 6, 6, 0, 7);
  g.fill();
}

/** A card with a few words above somebody's head. */
export function signCard(text: string): HTMLCanvasElement {
  const probe = inkOf(canvas(8, 8));
  probe.font = `84px ${LOUD}`;
  const w = Math.max(180, probe.measureText(text).width) + 110;
  return rimmed(w, 190, (g) => {
    g.fillStyle = '#ffe14d';
    g.beginPath();
    g.moveTo(18, 18);
    g.lineTo(w - 18, 18);
    g.lineTo(w - 18, 140);
    g.lineTo(w / 2 + 24, 140);
    g.lineTo(w / 2, 172);
    g.lineTo(w / 2 - 24, 140);
    g.lineTo(18, 140);
    g.closePath();
    g.fill();
    g.fillStyle = '#4a0f2c';
    g.font = `84px ${LOUD}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, w / 2, 84);
  }, 9);
}

/** The rubber stamp: TRUTH, NOT GUILTY. */
export function stampArt(text: string, colour = '#d3122e'): HTMLCanvasElement {
  const probe = inkOf(canvas(8, 8));
  probe.font = `150px ${LOUD}`;
  const w = clamp(probe.measureText(text).width + 130, 320, 1500);
  return painted(w + 40, 280, (g) => {
    g.translate(w / 2 + 20, 140);
    g.fillStyle = 'rgba(255,250,240,.93)';
    g.beginPath();
    g.roundRect(-w / 2 - 6, -112, w + 12, 224, 34);
    g.fill();
    g.strokeStyle = g.fillStyle = colour;
    g.lineWidth = 17;
    g.beginPath();
    g.roundRect(-w / 2 + 12, -94, w - 24, 188, 24);
    g.stroke();
    g.lineWidth = 5;
    g.beginPath();
    g.roundRect(-w / 2 + 30, -76, w - 60, 152, 14);
    g.stroke();
    fitFont(g, text, LOUD, 150, w - 90);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 0, 10);
    // the ink did not take everywhere
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 160; i++) {
      const x = ((i * 137.5) % w) - w / 2, y = ((i * 61.8) % 200) - 100;
      g.globalAlpha = 0.35;
      g.beginPath();
      g.arc(x, y, 1 + (i % 4), 0, 7);
      g.fill();
    }
  });
}

/** The number in front of a suspect. */
export const numberPlate = (n: number, soap = false): HTMLCanvasElement => rimmed(300, 210, (g) => {
  g.fillStyle = soap ? '#a5123f' : '#14202e';
  g.beginPath();
  g.roundRect(12, 12, 276, 186, 20);
  g.fill();
  g.strokeStyle = '#fffdf6';
  g.lineWidth = 6;
  g.beginPath();
  g.roundRect(24, 24, 252, 162, 14);
  g.stroke();
  g.fillStyle = '#ffe14d';
  g.font = `140px ${LOUD}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(n), 150, 112);
}, 8);

export const goldFrame = (w: number, h: number): HTMLCanvasElement => rimmed(w, h, (g) => {
  g.fillStyle = gold(g, 0, 0, w, h);
  g.beginPath();
  g.rect(12, 12, w - 24, h - 24);
  g.rect(w - 70, 70, -(w - 140), h - 140);
  g.fill('evenodd');
});

/** Cuts away the empty edge. */
export function cropped(c: HTMLCanvasElement): HTMLCanvasElement {
  const { width: w, height: h } = c;
  const d = inkOf(c).getImageData(0, 0, w, h).data;
  let [x0, y0, x1, y1] = [w, h, 0, 0];
  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      if (d[(y * w + x) * 4 + 3]! < 12) continue;
      [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
    }
  }
  if (x1 <= x0) return c;
  return painted(x1 - x0 + 8, y1 - y0 + 8, (g) => g.drawImage(c, 4 - x0, 4 - y0));
}
