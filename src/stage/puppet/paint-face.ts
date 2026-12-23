import { type Ink, drop, halo, heart, oval, shade } from '../canvas';
import { blend, css, light, parse, scaled, vivid } from '../colour';
import { TAU, clamp, mix } from '../math';
import type { FaceState } from './moods';

/** What stays the same in a face, whatever it feels. Lengths are in units of a face that is 512 wide. */
export interface FaceStyle {
  lid: string; lidDark: string;
  iris: [string, string];
  brow: string; browWidth: number;
  mouthLine: string;
  /** Drawn under the mouth, so that it stands out on dark things too. */
  mouthGlow: string;
  eyeGap: number; eyeSize: number; eyeStretch: number;
  lashes?: boolean;
  lips?: string;
  glasses?: string;
  monocle?: boolean;
  eyepatch?: boolean;
  moustache?: string;
}

const IRISES: [string, string][] = [
  ['#a86a35', '#6b3a18'], ['#7ab8d6', '#2c5f86'], ['#5fae5a', '#1f6b34'], ['#e0b04a', '#7a4a10'], ['#b48ae0', '#5b2a8c'],
  ['#4fb38a', '#1c6b4a'],
];

/** Lids in the colour of the thing, everything else so that it stands out against it. */
export function styleFor(colour: string, o: { lashes?: boolean; seed?: number } = {}): FaceStyle {
  const skin = parse(colour);
  const strong = vivid(skin, 1.35);
  const dark = light(skin) < 0.24;
  const seed = Math.abs(Math.round(o.seed ?? skin[0] + skin[1]));
  return {
    lid: css(blend(scaled(strong, dark ? 1.7 : 0.94), dark ? [120, 116, 140] : strong, 0.25)),
    lidDark: css(scaled(strong, dark ? 0.8 : 0.5)),
    iris: IRISES[seed % IRISES.length]!,
    brow: css(blend(scaled(strong, 0.22), [30, 12, 16], 0.5)),
    browWidth: o.lashes ? 14 : 22 + (seed % 3) * 2,
    mouthLine: css(blend(scaled(strong, 0.2), [42, 11, 16], 0.6)),
    mouthGlow: light(skin) < 0.42 ? 'rgba(255,214,180,.42)' : 'rgba(45,8,24,.22)',
    eyeGap: 76, eyeSize: 60, eyeStretch: o.lashes ? 1.2 : 1.1 + (seed % 4) * 0.03,
    ...(o.lashes ? { lashes: true } : {}),
  };
}

const EYE_Y = -46;
const MOUTH_Y = 78;

export function paintFace(g: Ink, size: number, c: FaceStyle, f: FaceState, t: number): void {
  g.clearRect(0, 0, size, size);
  g.save();
  g.translate(size / 2, size / 2);
  g.scale(size / 512, size / 512);
  g.lineJoin = g.lineCap = 'round';
  g.rotate(f.tilt * 0.12);
  g.translate(f.turn * 46, f.nod * 26);
  if (f.blush > 0.02) paintBlush(g, c, f);
  for (const side of [-1, 1] as const) paintEye(g, c, f, t, side);
  if (c.glasses) paintBridge(g, c.glasses);
  paintMouth(g, c, f, t);
  if (f.tear > 0.3) for (const side of [-1, 1] as const) paintTears(g, c, f, t, side);
  if (f.sweat > 0.05) paintSweat(g, f, t);
  if (f.vein > 0.05) paintVein(g, f, t);
  g.restore();
}

function paintBlush(g: Ink, c: FaceStyle, f: FaceState) {
  for (const side of [-1, 1]) {
    const x = side * (c.eyeGap + 44) * (1 - 0.18 * f.turn * side);
    g.fillStyle = halo(g, x, 50, 2, 58, [[0, `rgba(255,70,110,${0.62 * f.blush})`], [1, 'rgba(255,70,110,0)']]);
    g.fillRect(x - 60, -12, 120, 124);
  }
}

function paintEye(g: Ink, c: FaceStyle, f: FaceState, t: number, side: -1 | 1) {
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
  g.translate(side * 2, -b - 24 - lift * 30);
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
  stroke(0, c.brow);
  g.restore();
}

function paintMouth(g: Ink, c: FaceStyle, f: FaceState, t: number) {
  const open = clamp(f.mouth, 0, 1.15);
  const s = clamp(f.smile, -1, 1);
  const w = 72 * f.width * (1 - 0.44 * f.round) * (1 + 0.1 * Math.abs(s));
  const h = open * 78 * (1 + 0.22 * f.round);
  const shakeA = f.wobble * Math.sin(t * 31) * 5;
  const shakeB = f.wobble * Math.sin(t * 27 + 2) * 6;
  const corner = -s * 15;
  const top = -h * 0.3 + (s > 0 ? s * 9 : s * 16);
  const low = h * 0.86 + (s > 0 ? s * 19 : s * 2);
  const lips = (grow: number) => {
    const k = grow ? 1 : 0.92;
    g.beginPath();
    g.moveTo(-w * k, corner);
    g.bezierCurveTo(-w * 0.52, top - grow + shakeA, -w * 0.18, top - grow * 1.3, 0, top - grow * 0.4 + shakeB * 0.4);
    g.bezierCurveTo(w * 0.18, top - grow * 1.3, w * 0.52, top - grow - shakeA, w * k, corner);
    g.bezierCurveTo(w * 0.7, low + shakeB, w * 0.31, low + grow * 1.2, 0, low + grow * 1.2);
    g.bezierCurveTo(-w * 0.31, low + grow * 1.2, -w * 0.7, low - shakeB, -w * k, corner);
    g.closePath();
  };
  g.save();
  g.translate(f.side * 20 + f.turn * 10, MOUTH_Y + (c.moustache ? 10 : 0) + shakeA * 0.4);
  g.rotate(f.side * -0.12);
  if (open > 0.045 || f.grit > 0.05) {
    if (c.lips) {
      g.fillStyle = c.lips;
      lips(10);
      g.fill();
    } else {
      g.strokeStyle = c.mouthLine;
      g.lineWidth = 8;
      lips(0);
      g.stroke();
    }
    lips(0);
    g.save();
    g.clip();
    if (f.grit > 0.3) paintTeeth(g, w, (top + low) / 2);
    else paintInside(g, w, h, top, low, open);
    g.restore();
  } else {
    paintClosedMouth(g, c, w, corner, s, shakeA);
  }
  if (c.moustache) paintMoustache(g, c.moustache, open);
  g.restore();
}

function paintTeeth(g: Ink, w: number, middle: number) {
  g.fillStyle = '#fffdf7';
  g.fillRect(-w - 9, -160, 2 * w + 18, 360);
  g.strokeStyle = 'rgba(70,20,30,.55)';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(-w, middle);
  g.lineTo(w, middle);
  for (let i = -4; i <= 4; i++) {
    g.moveTo(i * w * 0.22, -90);
    g.lineTo(i * w * 0.22, 150);
  }
  g.stroke();
}

function paintInside(g: Ink, w: number, h: number, top: number, low: number, open: number) {
  g.fillStyle = '#4b0a1a';
  g.fillRect(-w - 9, -160, 2 * w + 18, 360);
  g.fillStyle = '#e8506a';
  oval(g, 0, low - h * 0.05, w * 0.56, Math.max(6, h * 0.42));
  g.fill();
  if (open < 0.14) return;
  g.fillStyle = '#fffdf7';
  g.beginPath();
  g.roundRect(-w * 0.8, top - 36, w * 1.6, 34 + Math.min(24, h * 0.24), 9);
  g.fill();
}

function paintClosedMouth(g: Ink, c: FaceStyle, w: number, corner: number, s: number, shake: number) {
  if (c.lips) {
    const shape = (dy: number, colour: string) => {
      g.fillStyle = colour;
      g.beginPath();
      g.moveTo(-w * 0.74, corner + dy);
      g.bezierCurveTo(-w * 0.36, corner + s * 22 - 21 + shake + dy, -w * 0.12, corner + s * 24 - 22 + dy, 0, corner + s * 24 - 12 + dy);
      g.bezierCurveTo(w * 0.12, corner + s * 24 - 22 + dy, w * 0.36, corner + s * 22 - 21 - shake + dy, w * 0.74, corner + dy);
      g.bezierCurveTo(w * 0.36, corner + s * 34 + 20 + dy, -w * 0.36, corner + s * 34 + 20 + dy, -w * 0.74, corner + dy);
      g.fill();
    };
    shape(8, 'rgba(45,8,24,.25)');
    shape(0, c.lips);
  }
  const line = (dy: number, colour: string, width: number) => {
    g.strokeStyle = colour;
    g.lineWidth = width;
    g.beginPath();
    g.moveTo(-w * 0.86, corner + dy);
    g.bezierCurveTo(-w * 0.4, corner + s * 32 + shake + dy, w * 0.4, corner + s * 32 - shake + dy, w * 0.86, corner + dy);
    g.stroke();
  };
  if (c.lips) return line(0, '#5c0720', 5);
  line(4, c.mouthGlow, 17);
  line(0, c.mouthLine, 12);
}

function paintMoustache(g: Ink, colour: string, open: number) {
  const half = (side: number, dy: number, fill: string) => {
    g.fillStyle = fill;
    g.beginPath();
    g.moveTo(0, -2 + dy);
    g.bezierCurveTo(side * 26, -22 + dy, side * 58, 2 + dy, side * 84, -4 + dy);
    g.bezierCurveTo(side * 112, -12 + dy, side * 112, -40 + dy, side * 92, -40 + dy);
    g.bezierCurveTo(side * 104, -30 + dy, side * 96, -16 + dy, side * 80, -16 + dy);
    g.bezierCurveTo(side * 56, -16 + dy, side * 30, 24 + dy, 0, 12 + dy);
    g.closePath();
    g.fill();
  };
  g.save();
  g.translate(0, -34 - open * 10);
  for (const side of [-1, 1]) half(side, 8, 'rgba(45,8,24,.28)');
  for (const side of [-1, 1]) half(side, 0, colour);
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
function paintBridge(g: Ink, colour: string) {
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

function paintTears(g: Ink, c: FaceStyle, f: FaceState, t: number, side: number) {
  const k = (f.tear - 0.3) / 0.7;
  const x0 = side * c.eyeGap * (1 - 0.16 * Math.abs(f.turn));
  const y0 = EYE_Y + c.eyeSize * 0.92;
  const long = mix(20, 215, k), wide = mix(6, 19, k);
  const edge = (v: number, way: number) =>
    [x0 + side * v * v * 20 + Math.sin(v * 9 - t * 13) * 2.4 + way * wide * (1 - 0.25 * v), y0 + long * v] as const;
  g.fillStyle = shade(g, [x0 - 12, 0, x0 + 14, 0], [[0, 'rgba(120,205,255,.95)'], [0.35, 'rgba(235,250,255,.98)'], [1, 'rgba(96,180,250,.95)']]);
  g.beginPath();
  for (let i = 0; i <= 12; i++) g.lineTo(...edge(i / 12, -1));
  for (let i = 12; i >= 0; i--) g.lineTo(...edge(i / 12, 1));
  g.closePath();
  g.fill();
  g.strokeStyle = 'rgba(30,100,190,.45)';
  g.lineWidth = 2.5;
  g.stroke();
  g.fillStyle = 'rgba(255,255,255,.95)';
  for (let i = 0; i < 3; i++) {
    const v = (t * 1.5 + i / 3 + (side > 0 ? 0.17 : 0)) % 1;
    oval(g, x0 + side * v * v * 20 - wide * 0.2, y0 + long * v, wide * 0.22, wide * 0.6);
    g.fill();
  }
}

function paintSweat(g: Ink, f: FaceState, t: number) {
  for (const [x, y, phase] of [[-172, -110, 0], [174, -90, 0.4], [150, -150, 0.75]] as const) {
    const v = (t * 0.9 + phase) % 1;
    g.save();
    g.globalAlpha = f.sweat * Math.sin(Math.PI * v);
    g.translate(x, y + v * 46);
    g.fillStyle = '#bfe8ff';
    g.strokeStyle = 'rgba(40,110,190,.6)';
    g.lineWidth = 3;
    drop(g, 16);
    g.fill();
    g.stroke();
    g.restore();
  }
}

function paintVein(g: Ink, f: FaceState, t: number) {
  const k = 1 + 0.12 * Math.sin(t * 16);
  g.save();
  g.translate(150, -150);
  g.scale(k, k);
  g.globalAlpha = f.vein;
  g.strokeStyle = '#d3122e';
  g.lineWidth = 11;
  for (let i = 0; i < 4; i++) {
    g.rotate(TAU / 4);
    g.beginPath();
    g.moveTo(8, -30);
    g.quadraticCurveTo(9, -9, 30, -8);
    g.stroke();
  }
  g.restore();
}
