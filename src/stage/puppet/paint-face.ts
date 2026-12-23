import { type Ink, drop, halo, oval, shade } from '../canvas';
import { blend, css, light, parse, scaled, vivid } from '../colour';
import { TAU, mix } from '../math';
import type { FaceState } from './moods';
import { paintBridge, paintEye, EYE_Y } from './paint-eyes';
import { paintMouth } from './paint-mouth';

/** What stays the same in a face, whatever it feels. Lengths are in units of a face that is 512 wide. */
export interface FaceStyle {
  lid: string; lidDark: string;
  iris: [string, string];
  brow: string; browWidth: number;
  mouthLine: string;
  /** Drawn under the mouth, so that it stands out on dark things too. */
  mouthGlow: string;
  eyeGap: number; eyeSize: number; eyeStretch: number;
  /** A light paper edge around brows and mouth: on dark things, and where they reach over the edge of a thin one. */
  rim?: string;
  /** So far above the middle the thing goes on: brows that want to go higher stay at its edge. */
  room: number;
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
export function styleFor(colour: string, o: { lashes?: boolean; seed?: number; room?: number; over?: boolean } = {}): FaceStyle {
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
    room: o.room ?? 200,
    ...(light(skin) < 0.4 || o.over ? { rim: '#f6e6d2' } : {}),
    ...(o.lashes ? { lashes: true } : {}),
  };
}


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
