import { type Ink, oval, painted, rimmed, shade } from '../canvas';
import { fitFont } from '../cards';
import { LOUD } from '../fonts';
import { hash } from '../math';
import { dot, heart } from './kit';

/** What belongs to a journey, each cut from paper with a white edge. */

const box = (g: Ink, x: number, y: number, w: number, h: number, r: number, colour: string | CanvasGradient) => {
  g.fillStyle = colour;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
};

/** A suitcase with straps, corners and the stickers of other journeys. The origin is the middle of its lower edge. */
function suitcase(g: Ink, x: number, y: number, w: number, h: number, i: number): void {
  const [skin, dark] = ([['#b5652f', '#7a3c18'], ['#2f7f8a', '#1a4f58'], ['#a82a44', '#6a1228'], ['#d9a441', '#8f6420']] as const)[i % 4]!;
  g.save();
  g.translate(x - w / 2, y - h);
  g.strokeStyle = dark;
  g.lineWidth = 9;
  g.beginPath();
  g.roundRect(w / 2 - 24, -15, 48, 26, 10);
  g.stroke();
  box(g, 0, 0, w, h, 11, skin);
  g.fillStyle = dark;
  for (const k of [0.2, 0.74]) g.fillRect(w * k, 0, w * 0.07, h);
  for (const [a, b] of [[0, 0], [w, 0], [0, h], [w, h]] as const) {
    g.save();
    g.beginPath();
    g.roundRect(0, 0, w, h, 11);
    g.clip();
    dot(g, a, b, 17);
    g.restore();
  }
  g.fillStyle = '#fff3dc';
  dot(g, w * 0.5, h * 0.52, h * 0.2);
  g.save();
  g.translate(w * 0.5, h * 0.5);
  g.fillStyle = '#d8344f';
  heart(g, h * 0.1);
  g.fill();
  g.restore();
  g.restore();
}

/** The lockers of the airliner. One has sprung open under all that luggage. */
export const lockers = (): HTMLCanvasElement => rimmed(1840, 200, (g) => {
  box(g, 10, 30, 1820, 150, 30, '#e8b79a');
  for (let i = 0; i < 8; i++) {
    const x = 26 + i * 225;
    if (i === 5) {
      box(g, x, 40, 212, 118, 22, '#5a1a34');
      suitcase(g, x + 66, 156, 104, 74, 1);
      suitcase(g, x + 160, 156, 78, 92, 2);
      box(g, x + 4, 4, 204, 30, 12, '#fff0dc');
      continue;
    }
    box(g, x, 40, 212, 118, 22, shade(g, [0, 40, 0, 158], [[0, '#fffaf0'], [1, '#f6d3b4']]));
    box(g, x + 80, 128, 52, 13, 6, '#c98a5a');
  }
  box(g, 20, 166, 1800, 13, 6, '#1f9a90');
}, 7);

/** The luggage net of the train, full of suitcases. */
export const rack = (): HTMLCanvasElement => rimmed(1840, 200, (g) => {
  for (let i = 0, x = 90; x < 1780; i++) {
    const w = 104 + 74 * hash(i + 3);
    suitcase(g, x, 158, w, 62 + 56 * hash(i + 17), i);
    x += w + 16 + 46 * hash(i + 8);
  }
  g.strokeStyle = 'rgba(255,226,160,.75)';
  g.lineWidth = 3;
  for (let x = 0; x < 1840; x += 26) for (const way of [-1, 1]) {
    g.beginPath();
    g.moveTo(x, 126);
    g.lineTo(x + way * 30, 172);
    g.stroke();
  }
  for (const y of [118, 166]) box(g, 6, y, 1828, 13, 6, shade(g, [0, y, 0, y + 13], [[0, '#ffe6a0'], [1, '#b57a1c']]));
  for (let i = 0; i < 9; i++) box(g, 20 + i * 222, 112, 12, 80, 5, '#c98a1c');
}, 6);

/** The word of the film, letter by letter on the board for arrivals. */
export const flapBoard = (word: string, soap: boolean): HTMLCanvasElement => rimmed(980, 250, (g) => {
  const letters = [...word.toUpperCase()], n = letters.length, wide = Math.min(118, 880 / n), left = 490 - (n * wide) / 2;
  g.strokeStyle = '#3a2430';
  g.lineWidth = 10;
  for (const x of [left + 20, 960 - left]) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, 60);
    g.stroke();
  }
  box(g, left - 26, 44, n * wide + 52, 190, 22, soap ? '#7a1f3c' : '#17121f');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  letters.forEach((letter, i) => {
    const x = left + i * wide;
    if (letter === ' ') return;
    box(g, x + 4, 62, wide - 8, 154, 10, shade(g, [0, 62, 0, 216], [[0, '#3a3346'], [0.49, '#2a2434'], [0.51, '#1c1824'], [1, '#2e2838']]));
    g.fillStyle = '#ffd98a';
    fitFont(g, letter, LOUD, 128, wide - 18);
    g.fillText(letter, x + wide / 2, 146);
    g.fillStyle = 'rgba(8,4,12,.75)';
    g.fillRect(x + 4, 137, wide - 8, 4);
  });
}, 8);

export const seat = (soap: boolean): HTMLCanvasElement => rimmed(330, 430, (g) => {
  const [light, mid, low] = soap ? ['#46c2b4', '#1f9a90', '#12625e'] : ['#a83a44', '#7a1c2e', '#4a0f1e'];
  box(g, 22, 18, 286, 400, 74, shade(g, [22, 0, 308, 0], [[0, mid!], [0.3, light!], [1, low!]]));
  g.strokeStyle = 'rgba(255,255,255,.28)';
  g.lineWidth = 5;
  for (const x of [96, 165, 234]) {
    g.beginPath();
    g.moveTo(x, 150);
    g.lineTo(x, 330);
    g.stroke();
  }
  box(g, 84, 18, 162, 104, 26, '#fffaf0');
  g.save();
  g.translate(165, 66);
  g.fillStyle = soap ? '#e2657a' : '#d9a441';
  if (soap) heart(g, 24);
  else oval(g, 0, 0, 30, 16);
  g.fill();
  g.restore();
  for (const x of [4, 268]) box(g, x, 250, 58, 170, 22, low!);
}, 8);

/** A handle to hold on to. */
export const strap = (): HTMLCanvasElement => rimmed(120, 400, (g) => {
  box(g, 50, 0, 20, 270, 4, '#8a4a24');
  g.strokeStyle = '#ffe3b0';
  g.lineWidth = 16;
  g.beginPath();
  g.arc(60, 326, 42, 0, 7);
  g.stroke();
}, 5);

/** An oxygen mask on its hose. */
export const mask = (): HTMLCanvasElement => rimmed(120, 460, (g) => {
  g.strokeStyle = '#e8eef2';
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(60, 0);
  g.lineTo(60, 340);
  g.stroke();
  box(g, 18, 334, 84, 100, 30, '#ffd23f');
  box(g, 10, 400, 100, 34, 14, '#f0a51e');
}, 5);

/** The lamp with a pleated shade that stands on every table of the dining car. */
export const tableLamp = (): HTMLCanvasElement => rimmed(300, 440, (g) => {
  box(g, 140, 200, 20, 190, 6, '#d9a441');
  box(g, 82, 384, 136, 34, 14, '#c98a1c');
  g.fillStyle = shade(g, [0, 40, 0, 230], [[0, '#ff8a8a'], [1, '#ffe0a0']]);
  g.beginPath();
  for (const [x, y] of [[96, 36], [204, 36], [276, 226], [24, 226]] as const) g.lineTo(x, y);
  g.fill();
  g.strokeStyle = 'rgba(168,42,68,.45)';
  g.lineWidth = 6;
  for (let i = 1; i < 6; i++) {
    g.beginPath();
    g.moveTo(96 + i * 18, 38);
    g.lineTo(24 + i * 42, 224);
    g.stroke();
  }
}, 8);

/** One half of the door of the airliner, with a round pane in it. */
export const planeDoor = (): HTMLCanvasElement => painted(330, 1060, (g) => {
  g.fillStyle = shade(g, [0, 0, 330, 0], [[0, '#e9c9a8'], [0.5, '#fffaf0'], [1, '#e0b48e']]);
  g.beginPath();
  g.rect(0, 0, 330, 1060);
  g.roundRect(70, 200, 190, 300, 95);
  g.fill('evenodd');
  g.strokeStyle = '#c98a5a';
  g.lineWidth = 16;
  g.beginPath();
  g.roundRect(62, 192, 206, 316, 103);
  g.stroke();
  box(g, 0, 700, 330, 26, 0, '#1f9a90');
  box(g, 0, 742, 330, 12, 0, '#e2657a');
  box(g, 206, 590, 96, 26, 13, '#c98a1c');
  g.save();
  g.translate(165, 880);
  g.fillStyle = '#e2657a';
  heart(g, 50);
  g.fill();
  g.restore();
});
