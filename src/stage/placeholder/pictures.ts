import { type Ink, drop, gold, halo, oval, painted, shade, star } from '../canvas';
import { hash } from '../math';

/**
 * Stand-ins for the paper pictures until `src/stage/paper/` is there. Only the ones that the two model plays need are
 * drawn; everything else gets a paper seal.
 */
const S = 512;
const DRAW: Record<string, (g: Ink) => void> = {
  drop: (g) => {
    g.translate(256, 310);
    g.fillStyle = shade(g, [-120, -260, 130, 190], [[0, '#c9f3ff'], [0.35, '#5fc3f2'], [0.75, '#2a86dd'], [1, '#1a55b8']]);
    drop(g, 178);
    g.fill();
    g.clip();
    g.fillStyle = 'rgba(255,255,255,.55)';
    oval(g, -96, 24, 20, 84, 0.22);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)';
    for (const [x, y, r] of [[92, 104, 12], [112, 66, 8], [70, 140, 8]] as const) {
      oval(g, x, y, r, r);
      g.fill();
    }
  },
  gas: (g) => {
    const puffs = [[256, 270, 118], [150, 290, 80], [362, 294, 82], [196, 196, 78], [312, 190, 84], [256, 150, 58]] as const;
    g.fillStyle = shade(g, [0, 80, 0, 390], [[0, '#f4ff9a'], [0.6, '#cbe64a'], [1, '#9fc32a']]);
    for (const [x, y, r] of puffs) {
      oval(g, x, y, r, r);
      g.fill();
    }
    g.fillStyle = 'rgba(255,255,230,.6)';
    oval(g, 200, 160, 38, 20, -0.4);
    g.fill();
  },
  duck: (g) => {
    g.fillStyle = shade(g, [0, 120, 0, 440], [[0, '#ffe45c'], [1, '#f2b21b']]);
    oval(g, 236, 330, 176, 108);
    g.fill();
    oval(g, 338, 178, 92, 88);
    g.fill();
    g.beginPath();
    g.moveTo(70, 300);
    g.quadraticCurveTo(36, 230, 66, 214);
    g.quadraticCurveTo(130, 230, 160, 290);
    g.fill();
    g.fillStyle = '#f07a24';
    oval(g, 436, 194, 48, 22);
    g.fill();
    g.fillStyle = '#2a1208';
    oval(g, 360, 158, 13, 16);
    g.fill();
    g.fillStyle = 'rgba(190,110,10,.35)';
    oval(g, 210, 320, 92, 50, -0.2);
    g.fill();
  },
  scissors: (g) => {
    g.lineCap = 'round';
    for (const s of [-1, 1]) {
      g.save();
      g.translate(256, 250);
      g.rotate(s * 0.32);
      g.fillStyle = shade(g, [-20, 0, 20, 0], [[0, '#eef4f8'], [1, '#9fb0bf']]);
      g.beginPath();
      g.moveTo(-18, 20);
      g.lineTo(0, -210);
      g.lineTo(22, 20);
      g.closePath();
      g.fill();
      g.strokeStyle = '#d3344f';
      g.lineWidth = 30;
      oval(g, 0, 120, 48, 62);
      g.stroke();
      g.restore();
    }
    g.fillStyle = '#5a6673';
    oval(g, 256, 250, 16, 16);
    g.fill();
  },
  molecule: (g) => {
    const atoms = [[256, 256, 84, '#ffd23f', '#e09a10'], [122, 178, 58, '#f0f4f8', '#a8b4c0'], [392, 184, 58, '#f0f4f8', '#a8b4c0'], [256, 418, 62, '#ff6f61', '#c0392b']] as const;
    g.strokeStyle = '#5a4a5c';
    g.lineWidth = 24;
    for (const [x, y] of atoms) {
      g.beginPath();
      g.moveTo(256, 256);
      g.lineTo(x, y);
      g.stroke();
    }
    for (const [x, y, r, a, b] of atoms) {
      g.fillStyle = halo(g, x - r * 0.3, y - r * 0.3, 2, r * 1.5, [[0, '#ffffff'], [0.3, a], [1, b]]);
      oval(g, x, y, r, r);
      g.fill();
    }
  },
  shadow: (g) => {
    g.fillStyle = shade(g, [0, 0, 0, S], [[0, '#2a2440'], [1, '#120e20']]);
    g.beginPath();
    g.moveTo(256, 40);
    g.bezierCurveTo(336, 40, 352, 110, 340, 176);
    g.bezierCurveTo(404, 210, 430, 300, 426, 508);
    g.lineTo(86, 508);
    g.bezierCurveTo(82, 300, 108, 210, 172, 176);
    g.bezierCurveTo(160, 110, 176, 40, 256, 40);
    g.fill();
  },
};

export function placeholderPicture(art: string, label = art): HTMLCanvasElement {
  return painted(S, S, DRAW[art] ?? ((g) => {
    const colours = ['#3fc1c9', '#ff8c42', '#9b5de5', '#ff5f86', '#7bc423'];
    g.translate(256, 256);
    g.fillStyle = colours[Math.floor(hash(label.length + label.charCodeAt(0)) * colours.length)]!;
    star(g, 220, 16, 0.88);
    g.fill();
    g.fillStyle = '#fffdf6';
    oval(g, 0, 0, 160, 160);
    g.fill();
    g.strokeStyle = gold(g, -160, -160, 160, 160);
    g.lineWidth = 10;
    g.stroke();
    g.fillStyle = '#3a0a20';
    g.font = `${Math.min(70, 520 / label.length)}px "Lilita One"`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(label, 0, 4);
  }));
}
