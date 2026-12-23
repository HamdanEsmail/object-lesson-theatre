import { type Ink, halo, heart, oval, shade } from '../canvas';
import { TAU, clamp, mix } from '../math';
import type { FaceState } from './moods';
import type { FaceStyle } from './paint-face';

export const EYE_Y = -46;

export function paintEye(g: Ink, c: FaceStyle, f: FaceState, t: number, side: -1 | 1) {
  const narrow = 0.98 - 0.26 * Math.max(0, f.turn * side);
  const a = c.eyeSize * narrow * (1 + 0.1 * f.wide);
  const b = c.eyeSize * c.eyeStretch * (1 + 0.16 * f.wide);
  g.save();
  g.translate(side * c.eyeGap * (1 - 0.16 * Math.abs(f.turn)), EYE_Y);
  if (c.eyepatch && side > 0) {
    paintPatch(g, a, b);
    paintBrow(g, c, f, side, b);
    return g.restore();
  }
  if (f.yawn > 0.3) {
    paintSqueezed(g, c, a, side);
    paintBrow(g, c, f, side, b * 0.5);
    return g.restore();
  }
  g.fillStyle = 'rgba(45,8,24,.26)';
  oval(g, 5, 12, a * 1.05, b * 1.03);
  g.fill();

  oval(g, 0, 0, a, b);
  g.save();
  g.clip();
  g.fillStyle = halo(g, 0, -b * 0.1, a * 0.1, b * 1.15, [[0, '#ffffff'], [0.62, '#fbf7f1'], [1, '#cfc4c6']]);
  g.fillRect(-a - 4, -b - 4, 2 * a + 8, 2 * b + 8);
  if (f.red > 0.05) paintVeins(g, f.red, a, b, side);
  paintIris(g, c, f, a, b);
  if (f.tear > 0.05) paintWater(g, f.tear, t, a, b);
  const lidEdge = paintLids(g, c, f, a, b, side);
  g.restore();

  g.strokeStyle = 'rgba(40,10,20,.55)';
  g.lineWidth = 3.4;
  oval(g, 0, 0, a, b);
  g.stroke();
  if (c.lashes) paintLashes(g, f, a, b, side, lidEdge);
  if (c.glasses) paintGlass(g, c.glasses, a, b, side);
  if (c.monocle && side > 0) paintMonocle(g, a, b);
  paintBrow(g, c, f, side, b);
  g.restore();
}

/** Shut as tight as one can: > < */
function paintSqueezed(g: Ink, c: FaceStyle, a: number, side: number) {
  g.fillStyle = c.lid;
  oval(g, 0, 0, a * 0.94, a * 0.72);
  g.fill();
  for (const [colour, width] of [['#fff4e4', 24], [c.mouthLine, 13]] as const) {
    g.strokeStyle = colour;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(side * a * 0.72, -a * 0.46);
    g.lineTo(-side * a * 0.5, 0);
    g.lineTo(side * a * 0.72, a * 0.46);
    g.stroke();
  }
}

function paintVeins(g: Ink, red: number, a: number, b: number, side: number) {
  g.strokeStyle = `rgba(214,40,60,${0.55 * red})`;
  g.lineWidth = 2.4;
  for (let i = 0; i < 9; i++) {
    const q = (i / 9) * TAU + 0.3 * side;
    g.beginPath();
    g.moveTo(Math.cos(q) * a * 1.02, Math.sin(q) * b * 1.02);
    g.quadraticCurveTo(Math.cos(q + 0.14) * a * 0.8, Math.sin(q + 0.14) * b * 0.8, Math.cos(q - 0.05) * a * 0.62, Math.sin(q - 0.05) * b * 0.62);
    g.stroke();
  }
}

function paintIris(g: Ink, c: FaceStyle, f: FaceState, a: number, b: number) {
  const r = c.eyeSize * 0.6;
  const x = clamp(f.lookX, -1, 1) * (a - r * 0.62);
  const y = clamp(f.lookY, -1, 1) * (b - r * 0.7);
  g.fillStyle = halo(g, x, y, r * 0.1, r, [[0, c.iris[0]], [0.72, c.iris[1]], [1, '#1d0d08']]);
  oval(g, x, y, r, r);
  g.fill();
  g.fillStyle = '#0c0508';
  oval(g, x, y, r * 0.58 * f.pupil, r * 0.58 * f.pupil);
  g.fill();
  if (f.love > 0.3) {
    g.save();
    g.translate(x, y - r * 0.04);
    g.fillStyle = '#ff4f86';
    heart(g, r * 0.74 * f.love);
    g.fill();
    g.restore();
  }
  g.fillStyle = '#ffffff';
  oval(g, x - r * 0.34, y - r * 0.4, r * 0.26, r * 0.3, -0.5);
  g.fill();
  oval(g, x + r * 0.34, y + r * 0.36, r * 0.12, r * 0.12);
  g.fill();
}

function paintWater(g: Ink, tear: number, t: number, a: number, b: number) {
  const k = Math.min(1, tear * 1.6);
  g.fillStyle = shade(g, [0, b * 0.35, 0, b], [[0, 'rgba(150,215,255,0)'], [1, `rgba(150,215,255,${0.85 * k})`]]);
  oval(g, 0, b * 0.86, a, b * 0.42);
  g.fill();
  g.fillStyle = `rgba(255,255,255,${0.9 * k})`;
  oval(g, -a * 0.34, b * 0.68 + Math.sin(t * 9) * 2, a * 0.17, 4);
  g.fill();
  oval(g, a * 0.22, b * 0.72 + Math.sin(t * 9 + 1) * 2, a * 0.1, 3);
  g.fill();
}

/** Returns the height of the edge of the upper lid. */
function paintLids(g: Ink, c: FaceStyle, f: FaceState, a: number, b: number, side: number): number {
  const open = clamp(f.open, 0, 1.25);
  const edge = mix(b * 1.04, -b * 1.12, Math.min(1, open));
  const sag = open < 0.12 ? b * 0.42 : -b * 0.34 * (open < 0.5 ? 1 : 0.9) - 2;
  g.save();
  g.rotate(clamp(f.brow, -1, 1) * side * -0.3);
  g.beginPath();
  g.moveTo(-a * 1.5, -b * 2.2);
  g.lineTo(a * 1.5, -b * 2.2);
  g.lineTo(a * 1.5, edge + 2);
  g.quadraticCurveTo(0, edge + sag, -a * 1.5, edge + 2);
  g.closePath();
  g.fillStyle = c.lid;
  g.fill();
  g.fillStyle = shade(g, [0, edge - b * 0.7, 0, edge + 4], [[0, 'rgba(255,255,255,.16)'], [1, 'rgba(0,0,0,.20)']]);
  g.fill();
  g.strokeStyle = c.lidDark;
  g.lineWidth = c.lashes ? 9 : 6;
  g.beginPath();
  g.moveTo(a * 1.5, edge + 2);
  g.quadraticCurveTo(0, edge + sag, -a * 1.5, edge + 2);
  g.stroke();
  g.restore();
  if (f.low > 0.01) {
    const up = b - 1.35 * b * f.low;
    g.fillStyle = c.lid;
    g.beginPath();
    g.moveTo(-a * 1.4, b * 2);
    g.lineTo(a * 1.4, b * 2);
    g.lineTo(a * 1.4, up + 8);
    g.quadraticCurveTo(0, up - b * 0.34, -a * 1.4, up + 8);
    g.closePath();
    g.fill();
    g.strokeStyle = c.lidDark;
    g.lineWidth = 5;
    g.stroke();
  }
  return edge;
}

function paintLashes(g: Ink, f: FaceState, a: number, b: number, side: number, edge: number) {
  const shut = f.open < 0.5;
  g.strokeStyle = '#1b0a12';
  g.lineWidth = 7;
  for (let i = 0; i < 4; i++) {
    const x = side * a * (0.5 + 0.17 * i);
    const rim = Math.sqrt(Math.max(0, 1 - (x / a) ** 2)) * b;
    const y = shut ? Math.min(edge, rim) : -rim;
    g.beginPath();
    g.moveTo(x, y + 3);
    g.quadraticCurveTo(x + side * (8 + 4 * i), y + (shut ? 6 : -14), x + side * (17 + 9 * i), y + (shut ? 14 : -26 + 3 * i));
    g.stroke();
  }
}

function paintBrow(g: Ink, c: FaceStyle, f: FaceState, side: number, b: number) {
  const lift = f.browY + (side > 0 ? f.skew : -f.skew * 0.45);
  const long = c.eyeSize * 0.9;
  const arc = f.brow < 0 || lift > 0.6 ? -17 : -8;
  g.save();
  // Raised brows stop at the edge of a flat thing, or they float in the air above it.
  const wish = 24 + lift * 30, most = Math.max(12, c.room - 4 + EYE_Y - b);
  g.translate(side * 2, -b - (wish > most ? most + (wish - most) * 0.25 : wish));
  g.rotate(clamp(f.brow, -1.2, 1.2) * side * -0.52);
  const stroke = (dy: number, colour: string) => {
    g.strokeStyle = colour;
    g.beginPath();
    g.moveTo(-long, dy);
    g.quadraticCurveTo(0, dy + arc, long, dy);
    g.stroke();
  };
  g.lineWidth = c.browWidth;
  stroke(7, 'rgba(45,8,24,.25)');
  if (c.rim) {
    g.lineWidth = c.browWidth + 9;
    stroke(0, c.rim);
    g.lineWidth = c.browWidth;
  }
  stroke(0, c.brow);
  g.restore();
}

function paintGlass(g: Ink, colour: string, a: number, b: number, side: number) {
  g.strokeStyle = colour;
  g.lineWidth = 11;
  oval(g, 0, 3, a * 1.2, b * 1.1);
  g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.6)';
  g.lineWidth = 3;
  g.beginPath();
  g.ellipse(-2, 0, a * 1.2, b * 1.1, 0, 3.5, 4.6);
  g.stroke();
  g.strokeStyle = colour;
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(side * a * 1.2, -8);
  g.lineTo(side * a * 1.62, -18);
  g.stroke();
}
export function paintBridge(g: Ink, colour: string) {
  g.strokeStyle = colour;
  g.lineWidth = 10;
  g.beginPath();
  g.moveTo(-10, EYE_Y);
  g.quadraticCurveTo(0, EYE_Y - 12, 10, EYE_Y);
  g.stroke();
}
function paintMonocle(g: Ink, a: number, b: number) {
  g.strokeStyle = '#d99f2b';
  g.lineWidth = 12;
  oval(g, 0, 2, a * 1.18, b * 1.1);
  g.stroke();
  g.lineWidth = 5;
  g.setLineDash([9, 8]);
  g.beginPath();
  g.moveTo(a * 1.1, b * 0.4);
  g.bezierCurveTo(a * 1.9, b * 1.3, a * 1.1, b * 2.2, a * 1.9, b * 3);
  g.stroke();
  g.setLineDash([]);
}
function paintPatch(g: Ink, a: number, b: number) {
  g.strokeStyle = '#17121d';
  g.lineWidth = 12;
  g.beginPath();
  g.moveTo(-a * 2.9, -b * 1.35);
  g.lineTo(a * 1.7, -b * 0.55);
  g.stroke();
  g.fillStyle = '#221a2b';
  g.beginPath();
  g.moveTo(-a * 1.12, -b * 0.7);
  g.lineTo(a * 1.12, -b * 0.6);
  g.bezierCurveTo(a * 1.2, b * 0.7, a * 0.4, b * 1.2, 0, b * 1.16);
  g.bezierCurveTo(-a * 0.6, b * 1.1, -a * 1.2, b * 0.4, -a * 1.12, -b * 0.7);
  g.fill();
  g.strokeStyle = 'rgba(255,255,255,.35)';
  g.lineWidth = 4;
  g.setLineDash([10, 9]);
  g.stroke();
  g.setLineDash([]);
}
