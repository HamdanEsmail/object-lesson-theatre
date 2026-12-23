import { type Ink, gold, heart, oval, painted, rimmed, shade, star } from '../canvas';
import { TAU } from '../math';

const fold = (g: Ink, points: [number, number][]) => {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
};

/** What is worn on the head and at the ears. */
export const HEADWEAR = {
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

  hoops: () => rimmed(160, 170, (g) => {
    g.strokeStyle = gold(g, 20, 20, 130, 150);
    g.lineWidth = 17;
    oval(g, 80, 92, 48, 56);
    g.stroke();
    g.fillStyle = gold(g, 60, 10, 100, 50);
    oval(g, 80, 30, 17, 17);
    g.fill();
  }, 6),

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
} satisfies Record<string, () => HTMLCanvasElement>;
