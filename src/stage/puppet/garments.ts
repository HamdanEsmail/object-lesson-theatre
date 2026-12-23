import type { Wear } from '@shared/words';
import { type Ink, drop, gold, halo, heart, oval, painted, rimmed, shade, star } from '../canvas';
import { TAU } from '../math';

/** The costumes as pictures: cut from paper, with a white rim. How they sit on a body is in wardrobe.ts. */
export type Garment = Exclude<Wear, 'glasses' | 'monocle' | 'moustache' | 'eyepatch' | 'lipstick' | 'stripes'> | 'steth' | 'collar';

const fold = (g: Ink, points: [number, number][]) => {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
};

export const GARMENTS: Record<Garment, () => HTMLCanvasElement> = {
  fedora: () => rimmed(432, 276, (g) => {
    g.fillStyle = '#332d3c';
    g.beginPath();
    g.moveTo(14, 190);
    g.quadraticCurveTo(110, 132, 215, 136);
    g.quadraticCurveTo(330, 132, 418, 178);
    g.quadraticCurveTo(330, 250, 205, 246);
    g.quadraticCurveTo(80, 246, 14, 190);
    g.fill();
    g.fillStyle = shade(g, [100, 0, 330, 0], [[0, '#5d5668'], [0.35, '#8a8094'], [0.6, '#6a6275'], [1, '#3a3444']]);
    g.beginPath();
    g.moveTo(98, 196);
    g.bezierCurveTo(96, 120, 110, 52, 146, 40);
    g.quadraticCurveTo(180, 34, 212, 62);
    g.quadraticCurveTo(250, 30, 286, 42);
    g.bezierCurveTo(322, 56, 334, 120, 336, 192);
    g.quadraticCurveTo(216, 226, 98, 196);
    g.fill();
    g.strokeStyle = 'rgba(30,22,40,.45)';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(212, 64);
    g.quadraticCurveTo(206, 100, 214, 130);
    g.stroke();
    g.fillStyle = '#17121d';
    g.beginPath();
    g.moveTo(97, 160);
    g.quadraticCurveTo(216, 196, 335, 156);
    g.lineTo(337, 194);
    g.quadraticCurveTo(216, 230, 97, 198);
    g.fill();
    g.fillStyle = shade(g, [0, 190, 0, 250], [[0, '#857b90'], [1, '#4c4557']]);
    g.beginPath();
    g.moveTo(14, 190);
    g.quadraticCurveTo(100, 224, 216, 226);
    g.quadraticCurveTo(330, 222, 418, 178);
    g.quadraticCurveTo(334, 262, 205, 256);
    g.quadraticCurveTo(76, 254, 14, 190);
    g.fill();
  }),

  trench: () => rimmed(620, 520, (g) => {
    g.fillStyle = shade(g, [0, 0, 620, 0], [[0, '#8c6b3f'], [0.22, '#caa56a'], [0.5, '#b48d53'], [0.78, '#d2ae74'], [1, '#7e5f36']]);
    g.beginPath();
    g.moveTo(40, 120);
    g.quadraticCurveTo(170, 196, 310, 204);
    g.quadraticCurveTo(450, 196, 580, 120);
    g.bezierCurveTo(612, 250, 590, 390, 560, 470);
    g.quadraticCurveTo(310, 520, 60, 470);
    g.bezierCurveTo(30, 390, 8, 250, 40, 120);
    g.fill();
    g.fillStyle = '#f4efe6';
    fold(g, [[236, 192], [384, 192], [312, 372]]);
    g.fill();
    g.fillStyle = '#a3183f';
    fold(g, [[290, 200], [334, 200], [324, 232], [342, 330], [312, 372], [284, 330], [300, 232]]);
    g.fill();
    g.strokeStyle = 'rgba(70,44,14,.55)';
    g.lineWidth = 6;
    for (const s of [-1, 1]) {
      g.fillStyle = '#d9b87f';
      fold(g, [[310 + s * 74, 190], [310 + s * 176, 168], [310 + s * 190, 268], [310 + s * 128, 262], [310, 392]]);
      g.fill();
      g.stroke();
      g.fillStyle = '#b18a50';
      g.beginPath();
      g.moveTo(310 + s * 66, 196);
      g.quadraticCurveTo(310 + s * 190, 176, 310 + s * 286, 44);
      g.quadraticCurveTo(310 + s * 308, 120, 310 + s * 250, 204);
      g.quadraticCurveTo(310 + s * 170, 226, 310 + s * 110, 216);
      g.closePath();
      g.fill();
      g.stroke();
      for (const y of [322, 396]) {
        g.fillStyle = '#4a2f12';
        oval(g, 310 + s * 114, y, 14, 14);
        g.fill();
      }
    }
    g.fillStyle = '#8d6833';
    g.beginPath();
    g.moveTo(24, 420);
    g.quadraticCurveTo(310, 470, 596, 420);
    g.lineTo(588, 460);
    g.quadraticCurveTo(310, 510, 32, 460);
    g.closePath();
    g.fill();
    g.stroke();
    g.strokeStyle = gold(g, 270, 430, 350, 500);
    g.lineWidth = 12;
    g.strokeRect(276, 434, 70, 54);
  }, 10),

  cap: () => rimmed(340, 220, (g) => {
    g.fillStyle = '#1d2f57';
    g.beginPath();
    g.moveTo(40, 120);
    g.bezierCurveTo(20, 40, 110, 18, 170, 18);
    g.bezierCurveTo(232, 18, 320, 40, 300, 120);
    g.closePath();
    g.fill();
    g.fillStyle = '#142244';
    g.fillRect(56, 112, 230, 42);
    g.fillStyle = '#0b1122';
    g.beginPath();
    g.moveTo(52, 150);
    g.quadraticCurveTo(170, 128, 290, 150);
    g.quadraticCurveTo(250, 204, 170, 204);
    g.quadraticCurveTo(92, 204, 52, 150);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.25)';
    oval(g, 150, 170, 60, 8, -0.05);
    g.fill();
    g.translate(170, 80);
    g.fillStyle = gold(g, -30, -40, 30, 40);
    star(g, 36);
    g.fill();
  }, 8),

  badge: () => rimmed(200, 200, (g) => {
    g.translate(100, 104);
    g.fillStyle = gold(g, -70, -80, 70, 80);
    star(g, 84, 6, 0.55);
    g.fill();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU - Math.PI / 2;
      oval(g, Math.cos(a) * 78, Math.sin(a) * 78, 11, 11);
      g.fill();
    }
    g.fillStyle = 'rgba(120,70,10,.8)';
    star(g, 32);
    g.fill();
  }, 7),

  scarf: () => rimmed(520, 460, (g) => {
    const stripes = () => {
      g.save();
      g.clip();
      g.fillStyle = '#c8344a';
      g.fillRect(0, 0, 520, 460);
      g.fillStyle = '#f3e2c0';
      for (let i = 0; i < 9; i++) g.fillRect(-10 + i * 66, 0, 26, 170);
      for (let i = 0; i < 6; i++) g.fillRect(300, 176 + i * 52, 160, 22);
      g.fillStyle = 'rgba(60,0,20,.18)';
      g.fillRect(0, 110, 520, 30);
      g.restore();
    };
    g.beginPath();
    g.roundRect(316, 90, 104, 330, 18);
    stripes();
    g.beginPath();
    g.moveTo(20, 60);
    g.quadraticCurveTo(260, 130, 500, 60);
    g.quadraticCurveTo(516, 110, 494, 142);
    g.quadraticCurveTo(260, 214, 26, 142);
    g.quadraticCurveTo(4, 110, 20, 60);
    stripes();
    g.strokeStyle = '#f3e2c0';
    g.lineWidth = 7;
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.moveTo(326 + i * 17, 418);
      g.lineTo(326 + i * 17, 444);
      g.stroke();
    }
  }),

  tie: () => rimmed(200, 380, (g) => {
    g.rotate(0.05);
    g.fillStyle = '#2d5f8f';
    fold(g, [[74, 24], [138, 20], [126, 74], [158, 280], [112, 350], [64, 288], [90, 76]]);
    g.fill();
    g.strokeStyle = 'rgba(255,225,150,.75)';
    g.lineWidth = 9;
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.moveTo(80 - i * 2, 118 + i * 38);
      g.lineTo(134 + i * 3, 92 + i * 38);
      g.stroke();
    }
    g.fillStyle = 'rgba(10,20,50,.4)';
    fold(g, [[90, 76], [126, 74], [130, 92], [87, 94]]);
    g.fill();
  }),

  bow: () => rimmed(300, 160, (g) => {
    for (const s of [-1, 1]) {
      g.fillStyle = '#15121c';
      g.beginPath();
      g.moveTo(150, 80);
      g.quadraticCurveTo(150 + s * 50, 20, 150 + s * 116, 26);
      g.quadraticCurveTo(150 + s * 104, 80, 150 + s * 116, 134);
      g.quadraticCurveTo(150 + s * 50, 140, 150, 80);
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,.18)';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(150 + s * 32, 72);
      g.lineTo(150 + s * 92, 48);
      g.moveTo(150 + s * 32, 88);
      g.lineTo(150 + s * 92, 110);
      g.stroke();
    }
    g.fillStyle = '#3a3350';
    oval(g, 150, 80, 23, 27);
    g.fill();
  }),

  chain: () => rimmed(500, 300, (g) => {
    for (let i = 0; i <= 18; i++) {
      const q = i / 18, x = 34 + q * 432, y = 34 + Math.sin(q * Math.PI) * 150;
      g.save();
      g.translate(x, y);
      g.rotate(Math.cos(q * Math.PI) * 0.7 + (i % 2) * 0.5);
      g.strokeStyle = gold(g, -20, -20, 20, 20);
      g.lineWidth = 11;
      oval(g, 0, 0, 20, 13);
      g.stroke();
      g.restore();
    }
    g.translate(250, 226);
    g.fillStyle = gold(g, -50, -50, 50, 50);
    oval(g, 0, 0, 54, 54);
    g.fill();
    g.fillStyle = 'rgba(120,70,10,.75)';
    star(g, 34);
    g.fill();
  }, 6),

  flower: () => rimmed(300, 300, (g) => {
    g.translate(150, 150);
    for (const turn of [0.5, 2.6, 3.9]) {
      g.save();
      g.rotate(turn);
      g.fillStyle = '#2f8f4e';
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(60, -46, 122, -6);
      g.quadraticCurveTo(62, 34, 0, 0);
      g.fill();
      g.restore();
    }
    for (const [n, far, r, colour] of [[8, 64, 40, '#c3123f'], [7, 44, 34, '#e11d50'], [5, 24, 28, '#f4406d']] as const) {
      for (let i = 0; i < n; i++) {
        const q = (i / n) * TAU + far;
        g.fillStyle = colour;
        oval(g, Math.cos(q) * far, Math.sin(q) * far, r, r * 0.82, q);
        g.fill();
        g.strokeStyle = 'rgba(110,0,40,.35)';
        g.lineWidth = 3;
        g.stroke();
      }
    }
    g.fillStyle = '#8f0a2e';
    oval(g, 0, 0, 17, 15);
    g.fill();
  }, 10),

  pearls: () => rimmed(500, 190, (g) => {
    for (let i = 0; i <= 16; i++) {
      const q = i / 16, x = 30 + q * 440, y = 30 + Math.sin(q * Math.PI) * 104, r = 19 + 7 * Math.sin(q * Math.PI);
      g.fillStyle = halo(g, x - r * 0.3, y - r * 0.4, 2, r * 1.4, [[0, '#ffffff'], [0.6, '#f0e8ef'], [1, '#a99bb5']]);
      oval(g, x, y, r, r);
      g.fill();
    }
  }, 6),

  hoops: () => rimmed(160, 170, (g) => {
    g.strokeStyle = gold(g, 20, 20, 130, 150);
    g.lineWidth = 17;
    oval(g, 80, 92, 48, 56);
    g.stroke();
    g.fillStyle = gold(g, 60, 10, 100, 50);
    oval(g, 80, 30, 17, 17);
    g.fill();
  }, 6),

  curlers: () => rimmed(244, 132, (g) => {
    g.fillStyle = shade(g, [0, 20, 0, 110], [[0, '#ff9ec2'], [0.5, '#ff5f98'], [1, '#d23570']]);
    g.beginPath();
    g.roundRect(24, 22, 192, 88, 40);
    g.fill();
    g.strokeStyle = 'rgba(140,10,60,.45)';
    g.lineWidth = 5;
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.moveTo(56 + i * 26, 24);
      g.quadraticCurveTo(66 + i * 26, 66, 56 + i * 26, 108);
      g.stroke();
    }
    g.strokeStyle = '#8f1b4b';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(20, 74);
    g.lineTo(222, 58);
    g.stroke();
  }, 8),

  crown: () => rimmed(320, 230, (g) => {
    g.fillStyle = gold(g, 20, 20, 300, 210);
    fold(g, [[34, 196], [22, 66], [92, 122], [160, 28], [228, 122], [298, 66], [286, 196]]);
    g.fill();
    g.fillStyle = 'rgba(120,70,10,.35)';
    g.fillRect(36, 164, 248, 12);
    for (const [x, y, colour] of [[22, 60, '#e0245a'], [160, 26, '#3fc1c9'], [298, 60, '#e0245a'], [94, 186, '#3fc1c9'], [160, 186, '#e0245a'], [226, 186, '#3fc1c9']] as const) {
      g.fillStyle = colour;
      oval(g, x, y, 14, 14);
      g.fill();
    }
  }, 8),

  cape: () => rimmed(420, 590, (g) => {
    g.fillStyle = shade(g, [0, 0, 420, 0], [[0, '#16101f'], [0.5, '#2a1f3a'], [1, '#0f0a16']]);
    g.beginPath();
    g.moveTo(150, 40);
    g.quadraticCurveTo(210, 14, 270, 40);
    g.bezierCurveTo(340, 140, 392, 330, 404, 560);
    for (const x of [344, 276, 210, 144, 76, 16]) g.quadraticCurveTo(x + 32, 528, x, 566);
    g.bezierCurveTo(28, 330, 80, 140, 150, 40);
    g.fill();
    g.fillStyle = '#b3102f';
    g.beginPath();
    g.moveTo(150, 70);
    g.quadraticCurveTo(210, 56, 270, 70);
    g.bezierCurveTo(330, 200, 356, 380, 360, 546);
    g.quadraticCurveTo(210, 500, 60, 546);
    g.bezierCurveTo(64, 380, 90, 200, 150, 70);
    g.fill();
    g.strokeStyle = 'rgba(60,0,20,.5)';
    g.lineWidth = 7;
    for (const x of [-80, -40, 0, 40, 80]) {
      g.beginPath();
      g.moveTo(210 + x * 0.4, 90);
      g.quadraticCurveTo(210 + x * 1.1, 300, 210 + x * 1.7, 520);
      g.stroke();
    }
  }),
  collar: () => rimmed(300, 210, (g) => {
    for (const s of [-1, 1]) {
      g.fillStyle = '#b3102f';
      g.beginPath();
      g.moveTo(150, 150);
      g.quadraticCurveTo(150 + s * 70, 120, 150 + s * 128, 14);
      g.quadraticCurveTo(150 + s * 140, 110, 150 + s * 60, 186);
      g.closePath();
      g.fill();
      g.fillStyle = '#1b1326';
      g.beginPath();
      g.moveTo(150 + s * 128, 14);
      g.quadraticCurveTo(150 + s * 140, 110, 150 + s * 60, 186);
      g.lineTo(150 + s * 84, 192);
      g.quadraticCurveTo(150 + s * 146, 120, 150 + s * 138, 14);
      g.closePath();
      g.fill();
    }
    g.fillStyle = gold(g, 130, 140, 170, 190);
    oval(g, 150, 160, 20, 20);
    g.fill();
  }, 8),

  tophat: () => rimmed(300, 240, (g) => {
    g.fillStyle = shade(g, [70, 0, 230, 0], [[0, '#3a3546'], [0.3, '#17131d'], [1, '#0c0a10']]);
    g.beginPath();
    g.moveTo(78, 30);
    g.quadraticCurveTo(150, 14, 222, 30);
    g.lineTo(212, 196);
    g.lineTo(88, 196);
    g.closePath();
    g.fill();
    oval(g, 150, 200, 132, 26);
    g.fill();
    g.fillStyle = '#b3163e';
    g.beginPath();
    g.moveTo(86, 160);
    g.quadraticCurveTo(150, 178, 214, 160);
    g.lineTo(212, 192);
    g.quadraticCurveTo(150, 208, 88, 192);
    g.closePath();
    g.fill();
  }, 8),

  veil: () => painted(420, 420, (g) => {
    g.fillStyle = 'rgba(24,18,32,.30)';
    g.beginPath();
    g.moveTo(70, 90);
    g.quadraticCurveTo(210, 10, 350, 90);
    g.quadraticCurveTo(410, 260, 396, 400);
    for (let i = 0; i < 9; i++) g.quadraticCurveTo(376 - i * 41, 376, 355 - i * 41, 404);
    g.quadraticCurveTo(10, 260, 70, 90);
    g.fill();
    g.strokeStyle = 'rgba(14,8,22,.55)';
    g.lineWidth = 2.5;
    g.save();
    g.clip();
    for (let i = -10; i < 24; i++) {
      g.beginPath();
      g.moveTo(i * 28, 0);
      g.lineTo(i * 28 + 420, 420);
      g.moveTo(i * 28, 420);
      g.lineTo(i * 28 + 420, 0);
      g.stroke();
    }
    g.restore();
    g.fillStyle = '#17111f';
    oval(g, 210, 74, 136, 40);
    g.fill();
    g.translate(292, 60);
    g.fillStyle = '#4a3a5c';
    for (let i = 0; i < 5; i++) {
      oval(g, Math.cos(i * 1.256) * 22, Math.sin(i * 1.256) * 22, 20, 16, i);
      g.fill();
    }
  }),

  doctor: () => rimmed(300, 176, (g) => {
    g.fillStyle = '#fdfdfd';
    g.beginPath();
    g.moveTo(40, 150);
    g.quadraticCurveTo(60, 40, 150, 36);
    g.quadraticCurveTo(240, 40, 260, 150);
    g.quadraticCurveTo(150, 118, 40, 150);
    g.fill();
    g.fillStyle = '#dfe9f2';
    g.beginPath();
    g.moveTo(40, 150);
    g.quadraticCurveTo(150, 118, 260, 150);
    g.lineTo(256, 124);
    g.quadraticCurveTo(150, 92, 44, 124);
    g.fill();
    g.fillStyle = '#ff4f86';
    g.translate(150, 78);
    heart(g, 26);
    g.fill();
  }, 7, '#3b2028'),
  steth: () => rimmed(290, 290, (g) => {
    g.strokeStyle = '#2b3b55';
    g.lineWidth = 15;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(50, 24);
    g.bezierCurveTo(56, 150, 230, 150, 238, 24);
    g.moveTo(146, 120);
    g.bezierCurveTo(146, 190, 196, 170, 200, 214);
    g.stroke();
    g.fillStyle = '#c9d3df';
    oval(g, 202, 236, 30, 30);
    g.fill();
    g.strokeStyle = '#8493a8';
    g.lineWidth = 7;
    g.stroke();
    g.fillStyle = '#eef3f8';
    oval(g, 196, 230, 13, 13);
    g.fill();
  }, 7),

  bandage: () => rimmed(420, 170, (g) => {
    g.rotate(-0.04);
    for (const [y, colour] of [[40, '#f7f1e6'], [78, '#ebe2d2'], [60, '#fffaf0']] as const) {
      g.fillStyle = colour;
      g.beginPath();
      g.moveTo(20, y + 10);
      g.quadraticCurveTo(210, y - 26, 400, y + 14);
      g.lineTo(398, y + 56);
      g.quadraticCurveTo(210, y + 18, 22, y + 54);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(120,90,60,.35)';
      g.lineWidth = 3;
      g.stroke();
    }
    g.translate(296, 84);
    g.rotate(0.6);
    for (const turn of [0, TAU / 4]) {
      g.save();
      g.rotate(turn);
      g.fillStyle = '#f2b184';
      g.beginPath();
      g.roundRect(-52, -17, 104, 34, 17);
      g.fill();
      g.restore();
    }
    g.fillStyle = '#fbd9bd';
    g.fillRect(-16, -16, 32, 32);
  }, 7),
};
/** A drop of water, used by garments of the bathroom and by tears that fall on stage. */
export const tearPicture = (): HTMLCanvasElement => rimmed(96, 112, (g) => {
  g.translate(48, 60);
  g.fillStyle = shade(g, [-20, -40, 20, 40], [[0, '#d8f3ff'], [1, '#3f9fe6']]);
  drop(g, 28);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.9)';
  oval(g, -9, 8, 6, 11, 0.3);
  g.fill();
}, 5);
