import { type Ink, gold, oval, painted, rimmed, shade } from '../canvas';
import { hash } from '../math';
import { type SetStuff, dot, heart, wood } from './kit';

/** What hangs, stands and steams in the kitchen, each cut from paper with a white edge. */

const steel = (g: Ink, x0: number, x1: number) => shade(g, [x0, 0, x1, 0], [[0, '#7f8fa3'], [0.3, '#eef4f8'], [0.55, '#a9b8c8'], [1, '#5d6b80']]);
const copper = (g: Ink, x0: number, x1: number) => shade(g, [x0, 0, x1, 0], [[0, '#8a3d1c'], [0.3, '#f7b27a'], [0.55, '#d0713a'], [1, '#7a3316']]);

/** A rail with pans, a sieve and a ladle. */
export const panRail = (): HTMLCanvasElement => rimmed(1240, 470, (g) => {
  g.fillStyle = gold(g, 0, 20, 0, 48);
  g.fillRect(20, 26, 1200, 20);
  const hook = (x: number, down: number) => {
    g.strokeStyle = '#c9d4de';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(x, 36);
    g.lineTo(x, down);
    g.stroke();
  };
  const pan = (x: number, handle: number, r: number, metal: CanvasGradient, inside: string) => {
    hook(x, 70);
    g.fillStyle = '#3a2a2e';
    g.beginPath();
    g.roundRect(x - 12, 64, 24, handle, 10);
    g.fill();
    g.fillStyle = metal;
    dot(g, x, 64 + handle + r - 12, r);
    g.fillStyle = inside;
    dot(g, x, 64 + handle + r - 12, r * 0.78);
    g.fillStyle = 'rgba(255,255,255,.22)';
    oval(g, x - r * 0.28, 64 + handle + r * 0.55, r * 0.3, r * 0.14, -0.6);
    g.fill();
  };
  pan(150, 110, 104, copper(g, 46, 254), '#6b2c16');
  pan(400, 90, 78, steel(g, 322, 478), '#3f4d60');
  pan(1070, 120, 112, copper(g, 958, 1182), '#6b2c16');
  // ladle
  hook(585, 80);
  g.fillStyle = steel(g, 570, 600);
  g.fillRect(577, 70, 16, 220);
  g.fillStyle = steel(g, 535, 640);
  g.beginPath();
  g.arc(585, 292, 48, 0, Math.PI);
  g.fill();
  // whisk
  hook(700, 80);
  g.fillStyle = '#d8344f';
  g.beginPath();
  g.roundRect(686, 70, 28, 110, 12);
  g.fill();
  g.strokeStyle = '#d6e0e8';
  g.lineWidth = 7;
  for (const w of [16, 36, 56]) {
    oval(g, 700, 258, w, 84);
    g.stroke();
  }
  // sieve
  hook(850, 80);
  g.fillStyle = '#d8344f';
  g.fillRect(842, 70, 16, 90);
  g.fillStyle = '#c9d4de';
  dot(g, 850, 226, 72);
  g.fillStyle = '#6f8096';
  dot(g, 850, 226, 60);
  g.strokeStyle = 'rgba(230,240,248,.75)';
  g.lineWidth = 3;
  for (let i = -5; i <= 5; i++) {
    const half = Math.sqrt(Math.max(0, 3500 - (i * 11) ** 2));
    g.beginPath();
    g.moveTo(850 + i * 11, 226 - half);
    g.lineTo(850 + i * 11, 226 + half);
    g.moveTo(850 - half, 226 + i * 11);
    g.lineTo(850 + half, 226 + i * 11);
    g.stroke();
  }
}, 8);

/** Two boards with jars, plates and a teapot that is nobody's relative. */
export const shelves = (soap: boolean): HTMLCanvasElement => rimmed(900, 760, (g) => {
  const jar = (x: number, floor: number, w: number, h: number, glass: string, lid: string, label: string) => {
    g.fillStyle = glass;
    g.beginPath();
    g.roundRect(x, floor - h, w, h, 18);
    g.fill();
    g.fillStyle = lid;
    g.fillRect(x + 6, floor - h - 20, w - 12, 30);
    g.fillStyle = '#fffdf6';
    g.fillRect(x + 10, floor - h * 0.62, w - 20, h * 0.34);
    g.fillStyle = label;
    g.save();
    g.translate(x + w / 2, floor - h * 0.45);
    heart(g, Math.min(w, h) * 0.13);
    g.fill();
    g.restore();
    g.fillStyle = 'rgba(255,255,255,.35)';
    g.fillRect(x + 12, floor - h + 14, 9, h - 30);
  };
  const board = (y: number) => {
    g.fillStyle = shade(g, [0, y, 0, y + 34], [[0, '#c98a4e'], [1, '#7d4722']]);
    g.fillRect(20, y, 860, 34);
    g.fillStyle = '#5d3216';
    for (const x of [90, 780]) {
      g.beginPath();
      g.moveTo(x, y + 34);
      g.lineTo(x + 30, y + 34);
      g.lineTo(x + 15, y + 78);
      g.closePath();
      g.fill();
    }
  };
  const accents = soap ? ['#e8455f', '#f0a01c', '#2f9d8a'] : ['#4a7fb5', '#c9a13a', '#8a4a5a'];
  jar(60, 300, 100, 170, '#f3c46a', accents[0]!, accents[0]!);
  jar(180, 300, 84, 120, '#d9e6c0', accents[2]!, accents[2]!);
  jar(286, 300, 110, 210, '#c56a4a', accents[1]!, accents[0]!);
  for (const [i, colour] of ['#fff8ea', accents[2]!, '#fff8ea'].entries()) {
    g.fillStyle = colour;
    dot(g, 520 + i * 110, 218, 84 - i * 4);
    g.fillStyle = 'rgba(40,20,40,.14)';
    dot(g, 520 + i * 110, 218, 58 - i * 4);
    g.fillStyle = colour;
    dot(g, 520 + i * 110, 218, 50 - i * 4);
  }
  board(300);
  // cups on hooks, and more on the lower board
  for (const [i, colour] of [accents[0]!, '#fff8ea', accents[1]!, accents[2]!].entries()) {
    const x = 170 + i * 175;
    g.strokeStyle = colour;
    g.lineWidth = 14;
    oval(g, x + 56, 408, 24, 28);
    g.stroke();
    g.fillStyle = colour;
    g.beginPath();
    g.roundRect(x - 40, 366, 92, 88, [8, 8, 34, 34]);
    g.fill();
  }
  jar(64, 680, 130, 140, '#9cc7d8', accents[1]!, accents[2]!);
  for (let i = 0; i < 5; i++) {
    g.fillStyle = [accents[0]!, '#fff3d6', accents[2]!, accents[1]!, '#6a4a7a'][i]!;
    g.fillRect(240 + i * 46, 540 + hash(i) * 26, 42, 140 - hash(i) * 26);
    g.fillStyle = 'rgba(255,255,255,.5)';
    g.fillRect(246 + i * 46, 574, 30, 8);
  }
  jar(520, 680, 96, 120, '#f0dcae', accents[0]!, accents[1]!);
  g.fillStyle = steel(g, 650, 840);
  g.beginPath();
  g.roundRect(660, 560, 160, 120, [60, 60, 20, 20]);
  g.fill();
  g.fillStyle = '#2b2430';
  dot(g, 740, 552, 13);
  board(680);
}, 8);

/** An enamelled stove with a burning oven, a pot and a pan on it. */
export const stove = (soap: boolean): HTMLCanvasElement => rimmed(760, 900, (g) => {
  const enamel = soap ? ['#fff6e2', '#e7cfae'] as const : ['#a9b9c6', '#5f7386'] as const;
  // pot and pan
  g.fillStyle = soap ? shade(g, [90, 0, 400, 0], [[0, '#a5123f'], [0.35, '#ff6b7f'], [1, '#8c0f34']]) : steel(g, 90, 400);
  g.beginPath();
  g.roundRect(110, 130, 270, 190, [16, 16, 46, 46]);
  g.fill();
  g.fillRect(70, 170, 350, 26);
  g.fillStyle = 'rgba(255,255,255,.3)';
  g.fillRect(140, 160, 22, 120);
  g.fillStyle = soap ? '#c91f4c' : '#8393a5';
  oval(g, 245, 128, 142, 24);
  g.fill();
  g.fillStyle = '#2b1a20';
  dot(g, 245, 98, 18);
  g.fillStyle = '#2f2a38';
  g.beginPath();
  g.roundRect(450, 262, 220, 58, [8, 8, 40, 40]);
  g.fill();
  g.fillRect(650, 268, 100, 18);
  // body
  g.fillStyle = shade(g, [0, 320, 0, 890], [[0, enamel[0]], [1, enamel[1]]]);
  g.beginPath();
  g.roundRect(30, 318, 700, 572, 26);
  g.fill();
  g.fillStyle = '#33262e';
  g.fillRect(30, 318, 700, 26);
  for (let i = 0; i < 5; i++) {
    g.fillStyle = gold(g, 90 + i * 130, 380, 140 + i * 130, 430);
    dot(g, 120 + i * 130, 404, 25);
    g.fillStyle = '#5a2a10';
    g.fillRect(117 + i * 130, 382, 7, 24);
  }
  g.strokeStyle = steel(g, 90, 670);
  g.lineWidth = 18;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(110, 486);
  g.lineTo(650, 486);
  g.stroke();
  g.fillStyle = '#2b1418';
  g.beginPath();
  g.roundRect(100, 524, 560, 300, 30);
  g.fill();
  g.fillStyle = shade(g, [0, 540, 0, 820], [[0, '#7a1f12'], [0.6, '#ff7a26'], [1, '#ffd35a']]);
  g.beginPath();
  g.roundRect(122, 546, 516, 256, 20);
  g.fill();
  g.fillStyle = 'rgba(60,14,6,.8)'; // something bakes
  g.beginPath();
  g.ellipse(380, 740, 150, 66, 0, Math.PI, 0);
  g.fill();
  g.fillRect(122, 738, 516, 10);
}, 9);

/** The hood above it, with a row of tiles and a lamp inside. */
export const hood = (soap: boolean): HTMLCanvasElement => rimmed(760, 460, (g) => {
  g.fillStyle = soap ? copper(g, 150, 610) : steel(g, 150, 610);
  g.beginPath();
  for (const [x, y] of [[290, 14], [470, 14], [500, 160], [720, 360], [40, 360], [260, 160]] as const) g.lineTo(x, y);
  g.closePath();
  g.fill();
  g.fillStyle = soap ? '#7a3316' : '#3c4a5e';
  g.fillRect(26, 356, 708, 58);
  g.fillStyle = '#ffe9a8';
  g.fillRect(210, 402, 340, 18);
  g.fillStyle = 'rgba(255,255,255,.55)';
  for (let i = 0; i < 9; i++) dot(g, 70 + i * 78, 385, 8);
}, 9);

/** The cupboards along the wall, with doors made of the visitor's own table. */
export const cupboards = (table: SetStuff['table'], w: number, h: number, doors: number, soap: boolean): HTMLCanvasElement => painted(w, h, (g) => {
  g.drawImage(wood(table, { from: 0.05, to: 0.45, w, h, warm: soap ? 'rgba(120,30,40,.34)' : 'rgba(14,26,52,.55)' }), 0, 0);
  const wide = w / doors;
  for (let i = 0; i < doors; i++) {
    const x = i * wide;
    g.strokeStyle = 'rgba(20,6,10,.6)';
    g.lineWidth = 7;
    g.strokeRect(x + 12, 26, wide - 24, h - 60);
    g.strokeStyle = 'rgba(255,240,214,.35)';
    g.lineWidth = 4;
    g.strokeRect(x + 30, 46, wide - 60, h - 100);
    g.fillStyle = gold(g, x, 0, x + wide, h);
    dot(g, x + (i % 2 ? 34 : wide - 34), h * 0.42, 10);
  }
  g.fillStyle = '#fffaf0';
  g.fillRect(0, 0, w, 14);
  g.fillStyle = 'rgba(10,2,8,.6)';
  g.fillRect(0, h - 26, w, 26);
});

/** Pots of herbs for the window sill. */
export const herbs = (): HTMLCanvasElement => rimmed(560, 230, (g) => {
  for (const [i, tone] of ['#3f9a4a', '#6db84a', '#2f8a5a'].entries()) {
    const x = 100 + i * 180;
    for (let k = 0; k < 11; k++) {
      g.fillStyle = k % 3 ? tone : '#a6d86a';
      oval(g, x + (hash(k + i * 11) - 0.5) * 120, 86 + (hash(k + 40 + i) - 0.5) * 100, 26, 15, hash(k) * 3);
      g.fill();
    }
    g.fillStyle = shade(g, [x - 50, 0, x + 50, 0], [[0, '#a5482a'], [0.4, '#e88a5a'], [1, '#8f3a20']]);
    g.beginPath();
    for (const [a, b] of [[-52, 128], [52, 128], [38, 216], [-38, 216]] as const) g.lineTo(x + a, b);
    g.closePath();
    g.fill();
    g.fillRect(x - 58, 118, 116, 24);
  }
}, 7);

/** The tall fridge at the edge of the room, with magnets on its door. */
export const fridge = (soap: boolean): HTMLCanvasElement => rimmed(420, 900, (g) => {
  g.fillStyle = shade(g, [0, 0, 420, 0], soap ? [[0, '#5fc0b4'], [0.4, '#a9e6da'], [1, '#3f9a90']] : [[0, '#46607e'], [0.4, '#8fa9c2'], [1, '#334a66']]);
  g.beginPath();
  g.roundRect(20, 16, 380, 860, [70, 70, 20, 20]);
  g.fill();
  g.fillStyle = 'rgba(10,10,30,.4)';
  g.fillRect(20, 290, 380, 8);
  g.fillStyle = steel(g, 50, 80);
  g.beginPath();
  g.roundRect(54, 170, 22, 100, 10);
  g.roundRect(54, 320, 22, 190, 10);
  g.fill();
  for (const [i, colour] of ['#ffd23f', '#e8455f', '#fff8ea', '#3f7fd8'].entries()) {
    g.save();
    g.translate(180 + (i % 2) * 120, 390 + Math.floor(i / 2) * 120);
    g.rotate((hash(i) - 0.5) * 0.4);
    g.fillStyle = colour;
    g.fillRect(-44, -40, 88, 80);
    g.fillStyle = 'rgba(40,10,30,.5)';
    for (let k = 0; k < 3; k++) g.fillRect(-32, -22 + k * 18, 50 + hash(k + i) * 14, 6);
    g.restore();
  }
}, 8);
