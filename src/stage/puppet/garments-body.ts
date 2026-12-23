import { type Ink, gold, halo, oval, rimmed, shade, star } from '../canvas';
import { TAU } from '../math';

const fold = (g: Ink, points: [number, number][]) => {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
};

/** What is worn around the neck and on the body. */
export const BODYWEAR = {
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

  // Large beads with a gap between them and a red stone in the middle: from far away a tight white row looks like teeth.
  pearls: () => rimmed(500, 210, (g) => {
    for (let i = 0; i <= 12; i++) {
      const q = i / 12, x = 28 + q * 444, y = 28 + Math.sin(q * Math.PI) * 104, r = 17 + 6 * Math.sin(q * Math.PI);
      g.fillStyle = halo(g, x - r * 0.3, y - r * 0.4, 1, r * 1.5, [[0, '#ffffff'], [0.45, '#f7dfe4'], [1, '#a8748c']]);
      oval(g, x, y, r, r);
      g.fill();
    }
    g.fillStyle = halo(g, 242, 160, 2, 44, [[0, '#ff9aa8'], [0.35, '#e0143c'], [1, '#6d0420']]);
    oval(g, 250, 168, 25, 32);
    g.fill();
  }, 4),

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

} satisfies Record<string, () => HTMLCanvasElement>;
