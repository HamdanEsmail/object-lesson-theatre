import * as THREE from 'three';
import type { TimeOfDay } from '@shared/words';
import { type Ink, gold, halo, oval, painted, rimmed, shade, star, textureOf } from '../canvas';
import { fitFont } from '../cards';
import { LOUD, SHOW } from '../fonts';
import { TAU, hash, mix } from '../math';
import { dot, gingham, many } from './kit';

/** What stands and floats out of doors, each cut from paper with a white edge. */

/** Far things take on the colour of the hour. */
const AIR: Record<TimeOfDay, string> = { morning: 'rgba(255,190,150,.30)', day: 'rgba(150,215,245,.18)', evening: 'rgba(120,24,96,.46)', night: 'rgba(26,14,78,.62)' };
const hazy = (g: Ink, time: TimeOfDay, w: number, h: number, much = 1) => {
  g.save();
  g.globalCompositeOperation = 'source-atop';
  g.globalAlpha = much;
  g.fillStyle = AIR[time];
  g.fillRect(0, 0, w, h);
  g.restore();
};

/** A soft line of hills. `rough` 0 is round, 1 is a mountain range. */
export const ridge = (w: number, h: number, o: { seed: number; rough: number; colours: [string, string]; time: TimeOfDay; haze?: number; snow?: boolean }): HTMLCanvasElement => rimmed(w, h, (g) => {
  const line = (x: number) => {
    const v = (x / w) * 9 + o.seed * 7, round = 0.5 + 0.28 * Math.sin(v) + 0.17 * Math.sin(v * 2.3 + o.seed);
    const saw = (k: number) => Math.abs(((v * k + o.seed) % 2) - 1);
    return h * (0.1 + 0.62 * (1 - (round * (1 - o.rough) + (saw(0.9) * 0.62 + saw(2.1) * 0.38) * o.rough)));
  };
  g.fillStyle = shade(g, [0, 0, 0, h], [[0, o.colours[0]], [1, o.colours[1]]]);
  g.beginPath();
  g.moveTo(-20, h + 20);
  for (let x = -20; x <= w + 20; x += 8) g.lineTo(x, line(x));
  g.lineTo(w + 20, h + 20);
  g.fill();
  g.save();
  g.clip();
  if (o.rough > 0.5) {
    g.fillStyle = 'rgba(255,255,255,.82)';
    for (let x = 0; x < w; x += 8) if (line(x) < h * 0.34) g.fillRect(x, line(x), 9, h * 0.07 + 12 * hash(x));
  } else {
    // fields, laid on like patches
    for (let i = 0; i < 16; i++) {
      g.fillStyle = i % 3 ? 'rgba(255,255,170,.13)' : 'rgba(10,60,40,.16)';
      oval(g, hash(i + o.seed) * w, h * (0.55 + 0.5 * hash(i + 9)), w * (0.05 + 0.06 * hash(i + 4)), h * 0.14, -0.1);
      g.fill();
    }
    if (o.snow) {
      g.fillStyle = 'rgba(245,250,255,.86)';
      g.fillRect(0, 0, w, h);
    }
  }
  g.restore();
  hazy(g, o.time, w, h, o.haze);
}, 7);

/** The small town far away. After dark its windows are lit. */
export const town = (time: TimeOfDay): HTMLCanvasElement => rimmed(1100, 330, (g) => {
  const dark = time === 'night' || time === 'evening', roofs = ['#c8503f', '#a5443a', '#d9743a', '#8a4a5a'], walls = ['#f6e2c0', '#f0cfa0', '#e6d8cc', '#f3e6d6'];
  const windows: [number, number][] = [];
  const house = (x: number, w: number, h: number, i: number) => {
    const y = 300 - h;
    g.fillStyle = walls[i % 4]!;
    g.fillRect(x, y, w, h + 12);
    g.fillStyle = roofs[(i * 3) % 4]!;
    g.beginPath();
    g.moveTo(x - 10, y + 4);
    g.lineTo(x + w / 2, y - 46 - 12 * hash(i));
    g.lineTo(x + w + 10, y + 4);
    g.fill();
    for (let a = x + 14; a < x + w - 16; a += 30) for (let b = y + 18; b < 280; b += 38) if (hash(a + b * 3) > 0.25) windows.push([a, b]);
  };
  for (let i = 0; i < 13; i++) house(24 + i * 82, 62 + 26 * hash(i), 74 + 74 * hash(i + 5), i);
  // a church, because every small town has one
  g.fillStyle = '#efe2cc';
  g.fillRect(520, 110, 58, 200);
  g.fillStyle = '#4f7f7a';
  g.beginPath();
  for (const [x, y] of [[508, 114], [549, 14], [590, 114]] as const) g.lineTo(x, y);
  g.fill();
  hazy(g, time, 1100, 330);
  g.fillStyle = dark ? '#ffd35a' : '#6f8fa8';
  for (const [x, y] of windows) g.fillRect(x, y, 14, 19);
  dot(g, 549, 148, 13);
}, 7);

/** The word of the film in tall letters on the slope, like those above Hollywood. */
export const letters = (word: string, dark: boolean): HTMLCanvasElement => rimmed(1000, 280, (g) => {
  g.strokeStyle = '#6a4a38';
  g.lineWidth = 9;
  const size = fitFont(g, word, LOUD, 190, 900), wide = g.measureText(word).width;
  for (let x = 510 - wide / 2; x <= 500 + wide / 2; x += 46) {
    g.beginPath();
    g.moveTo(x, 190);
    g.lineTo(x, 268);
    g.stroke();
  }
  g.textAlign = 'center';
  g.fillStyle = dark ? '#c9446a' : '#7a1030';
  g.fillText(word, 507, 207);
  g.fillStyle = shade(g, [0, 200 - size, 0, 200], dark ? [[0, '#ffffff'], [1, '#ffe9c4']] : [[0, '#ff5a6e'], [1, '#d8243f']]);
  g.fillText(word, 500, 200);
}, 6);

export const sunMoon = (dark: boolean): HTMLCanvasElement => rimmed(560, 560, (g) => {
  if (dark) {
    g.fillStyle = halo(g, 240, 230, 20, 260, [[0, '#fffbe0'], [1, '#ffdf86']]);
    dot(g, 280, 280, 214);
    for (const [x, y, r] of [[200, 210, 44], [340, 270, 58], [250, 370, 34], [390, 390, 24], [320, 160, 20], [160, 310, 20]] as const) {
      g.fillStyle = 'rgba(214,156,70,.42)';
      dot(g, x, y, r);
      g.fillStyle = 'rgba(255,240,190,.5)';
      dot(g, x + r * 0.14, y + r * 0.16, r * 0.8);
    }
    return;
  }
  g.save();
  g.translate(280, 280);
  g.fillStyle = '#ffb52e';
  star(g, 262, 18, 0.8);
  g.fill();
  g.restore();
  g.fillStyle = halo(g, 250, 240, 20, 220, [[0, '#fffbe0'], [1, '#ffd23f']]);
  dot(g, 280, 280, 190);
}, 9);

/** A cloud in two layers. Heavy ones carry rain. */
export const cloud = (seed: number, heavy: boolean, time: TimeOfDay): HTMLCanvasElement => rimmed(620, 300, (g) => {
  const tones = heavy ? ['#7f86a8', '#a4abc8', '#c2c8dd'] : ['#cfe0f2', '#ecf4fb', '#ffffff'];
  tones.forEach((tone, layer) => {
    g.fillStyle = tone;
    for (let i = 0; i < 8; i++) {
      const k = i / 7, bump = Math.sin(k * Math.PI);
      dot(g, 90 + k * 440 + (hash(i + seed) - 0.5) * 34, 220 - bump * 74 * (0.6 + 0.5 * hash(i + seed * 3)) - layer * 13, 34 + bump * 50 * (0.75 + 0.4 * hash(i + seed * 5)) - layer * 10);
    }
  });
  hazy(g, time, 620, 300, 0.72);
}, 8);

/** The old tree on the hill: a trunk, and a crown that sways above it. */
export const trunk = (): HTMLCanvasElement => rimmed(360, 760, (g) => {
  g.fillStyle = shade(g, [90, 0, 270, 0], [[0, '#5a3220'], [0.4, '#9a6238'], [1, '#4a2818']]);
  g.beginPath();
  g.moveTo(40, 746);
  g.quadraticCurveTo(130, 660, 130, 430);
  g.quadraticCurveTo(110, 260, 24, 120);
  g.lineTo(60, 96);
  g.quadraticCurveTo(150, 210, 176, 300);
  g.quadraticCurveTo(200, 160, 180, 20);
  g.lineTo(226, 20);
  g.quadraticCurveTo(250, 180, 236, 300);
  g.quadraticCurveTo(280, 220, 324, 160);
  g.lineTo(348, 190);
  g.quadraticCurveTo(262, 330, 252, 460);
  g.quadraticCurveTo(250, 670, 332, 746);
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(40,16,8,.4)';
  g.lineWidth = 6;
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    g.moveTo(150 + i * 20, 720);
    g.quadraticCurveTo(160 + i * 14, 560, 150 + i * 20, 390);
    g.stroke();
  }
  g.fillStyle = '#2f1710';
  oval(g, 192, 470, 22, 34);
  g.fill();
}, 8);
export const crown = (snow: boolean, blossom: boolean): HTMLCanvasElement => rimmed(900, 640, (g) => {
  const tones = snow ? ['#8fa9c4', '#c9dcec', '#ffffff'] : ['#1f6a48', '#35915a', '#74bd5a'];
  tones.forEach((tone, layer) => {
    g.fillStyle = tone;
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * TAU, k = 1 - layer * 0.24;
      dot(g, 450 + Math.cos(a) * 270 * k - layer * 24, 330 + Math.sin(a) * 160 * k - layer * 34, (104 - layer * 22) * (0.84 + 0.3 * hash(i + layer * 20)));
    }
    oval(g, 450 - layer * 24, 330 - layer * 34, 280 - layer * 70, 170 - layer * 44);
    g.fill();
  });
  for (let i = 0; i < 46; i++) {
    const a = hash(i) * TAU, r = Math.sqrt(hash(i + 60));
    g.fillStyle = blossom ? (i % 3 ? '#ff9cb8' : '#fff0f4') : 'rgba(210,240,140,.5)';
    oval(g, 440 + Math.cos(a) * 330 * r, 320 + Math.sin(a) * 210 * r, blossom ? 13 : 17, blossom ? 13 : 8, a);
    g.fill();
  }
}, 9);

/** The edge of the hill, in blades of grass. */
export const grassEdge = (snow: boolean): HTMLCanvasElement => rimmed(2048, 130, (g) => {
  for (const [layer, tone] of (snow ? ['#b9cfe2', '#eef6fc'] : ['#2f7d4a', '#58a84e']).entries()) {
    g.fillStyle = tone;
    g.beginPath();
    g.moveTo(-10, 140);
    for (let i = 0; i <= 150; i++) {
      const x = (i / 150) * 2060, lean = (hash(i + layer * 200) - 0.5) * 16;
      g.lineTo(x - 7, 78 + layer * 16);
      g.lineTo(x + lean, 22 + layer * 24 + hash(i + layer * 77) * 34);
      g.lineTo(x + 7, 78 + layer * 16);
    }
    g.lineTo(2060, 140);
    g.fill();
  }
}, 5);
export const meadow = (snow: boolean): HTMLCanvasElement => painted(1400, 700, (g) => {
  g.fillStyle = shade(g, [0, 0, 0, 700], snow ? [[0, '#dceaf5'], [1, '#c3d8ea']] : [[0, '#58a84e'], [1, '#3b8a48']]);
  g.fillRect(0, 0, 1400, 700);
  for (let i = 0; i < 26; i++) {
    g.fillStyle = snow ? 'rgba(255,255,255,.5)' : i % 2 ? 'rgba(170,220,90,.17)' : 'rgba(10,70,40,.14)';
    oval(g, hash(i) * 1400, hash(i + 30) * 700, 90 + 130 * hash(i + 7), 18 + 24 * hash(i + 3));
    g.fill();
  }
  g.lineWidth = 3;
  for (let i = 0; i < 520; i++) {
    const x = hash(i + 100) * 1400, y = hash(i + 700) * 700;
    g.strokeStyle = snow ? 'rgba(130,165,200,.35)' : i % 3 ? 'rgba(20,80,40,.35)' : 'rgba(200,236,120,.5)';
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (hash(i) - 0.5) * 12, y - 16);
    g.stroke();
  }
});

/** A bush with roses, or with snow on it. */
export const bush = (snow: boolean, roses: boolean): HTMLCanvasElement => rimmed(560, 330, (g) => {
  for (const [layer, tone] of (snow ? ['#7f9ab8', '#dfeaf4'] : ['#1d6244', '#3f9a52']).entries()) {
    g.fillStyle = tone;
    for (let i = 0; i < 7; i++) dot(g, 84 + i * 66, 226 - Math.sin((i / 6) * Math.PI) * 96 - layer * 14, 72 - layer * 17);
    g.fillRect(60, 220, 440, 96);
  }
  for (let i = 0; i < 15; i++) {
    const x = 70 + hash(i) * 420, y = 120 + hash(i + 8) * 160;
    g.fillStyle = roses ? '#d8244c' : '#ffe08a';
    dot(g, x, y, roses ? 19 : 11);
    g.fillStyle = roses ? '#ff7a94' : '#fff6d0';
    dot(g, x - 3, y - 4, roses ? 10 : 6);
  }
}, 8);

/** A lamp post, for whoever waits in the rain. */
export const lampPost = (): HTMLCanvasElement => rimmed(260, 900, (g) => {
  g.fillStyle = shade(g, [90, 0, 170, 0], [[0, '#141b34'], [0.4, '#4a5a88'], [1, '#101529']]);
  g.fillRect(116, 210, 28, 640);
  g.beginPath();
  g.roundRect(76, 826, 108, 58, 12);
  g.roundRect(98, 770, 64, 40, 10);
  g.roundRect(100, 440, 60, 22, 8);
  g.fill();
  g.beginPath();
  for (const [x, y] of [[56, 74], [130, 16], [204, 74]] as const) g.lineTo(x, y);
  g.closePath();
  g.fill();
  g.fillRect(86, 196, 88, 22);
  g.fillStyle = '#ffe9a0';
  g.beginPath();
  for (const [x, y] of [[66, 78], [194, 78], [170, 196], [90, 196]] as const) g.lineTo(x, y);
  g.closePath();
  g.fill();
}, 8);

/** The roof of a telephone box, for the door that stands alone on the hill. */
export const boxRoof = (): HTMLCanvasElement => rimmed(900, 230, (g) => {
  g.fillStyle = shade(g, [0, 0, 0, 220], [[0, '#e8364e'], [1, '#a5122e']]);
  g.beginPath();
  g.moveTo(60, 110);
  g.quadraticCurveTo(450, -70, 840, 110);
  g.closePath();
  g.fill();
  g.fillRect(24, 100, 852, 116);
  g.fillStyle = '#fff6df';
  g.fillRect(110, 122, 680, 72);
  g.fillStyle = '#2a1408';
  g.font = `58px ${SHOW}`;
  g.textAlign = 'center';
  g.fillText('Telephone', 450, 178);
}, 8);

/** A wing of a garden gate, white boards with a heart in them. */
export const gateWing = (): HTMLCanvasElement => painted(330, 1060, (g) => {
  g.fillStyle = shade(g, [0, 0, 0, 1060], [[0, '#fffdf6'], [1, '#e2d6c4']]);
  g.fillRect(0, 60, 330, 1000);
  g.fillStyle = 'rgba(70,40,60,.35)';
  for (let i = 0; i < 6; i++) g.fillRect(i * 55, 60, 5, 1000);
  g.fillStyle = '#58a84e';
  for (let i = 0; i < 16; i++) {
    oval(g, 20 + hash(i) * 120, 1040 - i * 58, 26, 13, hash(i + 3) * 3);
    g.fill();
  }
  g.fillStyle = '#d8244c';
  for (let i = 0; i < 8; i++) dot(g, 30 + hash(i + 40) * 90, 1000 - i * 112, 21);
  g.fillStyle = 'rgba(60,20,50,.5)';
  g.fillRect(0, 200, 330, 26);
  g.fillRect(0, 860, 330, 26);
  g.fillStyle = gold(g, 270, 540, 310, 600);
  dot(g, 296, 570, 17);
});

/** The cloth of a picnic, long enough to hide who sits on a box. */
export const picnic = (soap: boolean): HTMLCanvasElement => painted(1300, 170, (g) => {
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(1300, 0);
  g.lineTo(1300, 140);
  for (let i = 0; i < 20; i++) g.arc(1267.5 - i * 65, 138, 32.5, 0, Math.PI);
  g.closePath();
  g.save();
  g.clip();
  gingham(g, 0, 0, 1300, 170, 34, soap ? '#d8344f' : '#2f6fb0', '#fff6ea');
  g.fillStyle = 'rgba(40,0,30,.16)';
  for (let i = 0; i < 20; i++) g.fillRect(i * 65 + 40, 0, 18, 170);
  g.fillStyle = 'rgba(255,255,255,.8)';
  g.fillRect(0, 0, 1300, 9);
  g.restore();
});

/** Rain in short paper strokes, or flakes that rock down slowly, between two depths of the stage. */
export const fallen = (snow: boolean, [far, near]: [number, number]) => {
  const picture = snow ? painted(48, 48, (g) => {
    g.fillStyle = '#ffffff';
    g.translate(24, 24);
    star(g, 23, 6, 0.42);
    g.fill();
    dot(g, 0, 0, 11);
  }) : painted(16, 96, (g) => {
    g.fillStyle = shade(g, [0, 0, 0, 96], [[0, 'rgba(206,230,255,0)'], [1, 'rgba(226,242,255,.85)']]);
    g.beginPath();
    g.roundRect(4, 0, 8, 96, 4);
    g.fill();
  });
  const speed = snow ? 1.1 : 15, high = 13;
  return many(snow ? 0.22 : 0.07, snow ? 0.22 : 0.8, snow ? 90 : 110, new THREE.MeshBasicMaterial({ map: textureOf(picture), transparent: true, depthWrite: false }), (i, t, o) => {
    const v = (hash(i + 40) * high + t * speed * (0.8 + 0.4 * hash(i))) % high;
    o.position.set((hash(i + 5) - 0.5) * 24 + (snow ? 0.5 * Math.sin(t * 0.9 + i) : 0.16 * v), high - v, mix(far, near, hash(i + 90)));
    o.rotation.z = snow ? t * 0.5 + i : -0.16;
  });
};
