import type * as THREE from 'three';
import { type Ink, oval, painted, textureOf } from '../canvas';
import { TAU } from '../math';

/** White gloves and shoes, drawn once and shared by everybody. The thumb is on the left; the other hand is mirrored. */
export type Glove = 'open' | 'point' | 'fist' | 'up' | 'flat' | 'hang' | 'claw';

type Finger = [x0: number, y0: number, x1: number, y1: number, thick: number];
const SHAPES: Record<Glove, { palm: [number, number, number, number]; fingers: Finger[]; thumb: Finger }> = {
  open: { palm: [128, 150, 46, 50], fingers: [[92, 116, 62, 48, 30], [116, 104, 108, 26, 31], [146, 106, 158, 32, 31], [168, 124, 206, 66, 29]], thumb: [96, 166, 38, 142, 31] },
  // The finger stands at the edge of the hand and the thumb far out. A single finger in the middle would be a rude sign.
  point: { palm: [138, 160, 46, 44], fingers: [[104, 138, 94, 24, 34], [140, 134, 144, 128, 34], [166, 146, 172, 140, 31]], thumb: [108, 178, 42, 152, 33] },
  fist: { palm: [128, 140, 50, 44], fingers: [[96, 122, 92, 108, 34], [122, 114, 121, 100, 35], [150, 118, 154, 104, 34], [170, 136, 176, 126, 31]], thumb: [92, 156, 136, 152, 30] },
  // An open palm that offers something: the fingers bend upwards, and so does the thumb.
  up: { palm: [122, 156, 45, 43], fingers: [[100, 130, 100, 56, 30], [122, 120, 136, 36, 31], [146, 128, 178, 56, 30]], thumb: [154, 168, 212, 146, 31] },
  // The edge of a hand, the fingers side by side.
  flat: { palm: [128, 158, 42, 44], fingers: [[106, 130, 106, 56, 29], [128, 124, 130, 42, 30], [150, 130, 154, 58, 29]], thumb: [98, 164, 70, 124, 28] },
  hang: { palm: [128, 112, 42, 44], fingers: [[104, 142, 94, 190, 29], [126, 150, 124, 206, 30], [150, 144, 158, 192, 29]], thumb: [96, 104, 62, 136, 28] },
  claw: { palm: [128, 154, 46, 46], fingers: [[92, 122, 56, 74, 27], [118, 108, 112, 40, 27], [148, 112, 170, 46, 27], [168, 132, 214, 92, 26]], thumb: [96, 166, 44, 156, 27] },
};

const LINE = '#3b2028';
const cache = new Map<string, THREE.CanvasTexture>();
const once = (key: string, make: () => HTMLCanvasElement) => {
  let t = cache.get(key);
  if (!t) cache.set(key, (t = textureOf(make())));
  return t;
};

/** A glove as a picture, for hands as large as the stage. */
export const glovePicture = (shape: Glove, size = 700): HTMLCanvasElement => painted(size, size, (g) => {
  g.scale(size / 256, size / 256);
  drawGlove(g, shape);
});
export const glove = (shape: Glove): THREE.CanvasTexture => once(`glove ${shape}`, () => glovePicture(shape, 256));

function drawGlove(g: Ink, shape: Glove) {
  const { palm, fingers, thumb } = SHAPES[shape];
  const all = [...fingers, thumb];
  g.lineCap = g.lineJoin = 'round';
  const layer = (grow: number, colour: string) => {
    g.strokeStyle = g.fillStyle = colour;
    oval(g, palm[0], palm[1], palm[2] + grow, palm[3] + grow);
    g.fill();
    for (const [x0, y0, x1, y1, thick] of all) {
      g.lineWidth = thick + 2 * grow;
      g.beginPath();
      g.moveTo(x0, y0);
      g.quadraticCurveTo((x0 + x1) / 2 + (x1 - 128) * 0.06, (y0 + y1) / 2, x1, y1);
      g.stroke();
    }
  };
  layer(13, '#ffffff');
  layer(6.5, LINE);
  layer(0, '#fdfbf6');
  g.globalCompositeOperation = 'source-atop';
  g.strokeStyle = 'rgba(90,60,90,.16)';
  for (const [x0, y0, x1, y1, thick] of all) {
    g.lineWidth = thick * 0.4;
    g.beginPath();
    g.moveTo(x0 + thick * 0.3, y0 + 4);
    g.lineTo(x1 + thick * 0.3, y1 + 4);
    g.stroke();
  }
  g.globalCompositeOperation = 'source-over';
  g.strokeStyle = LINE;
  g.lineWidth = 4.5;
  if (shape !== 'flat') {
    for (const d of [-16, 0, 16]) {
      g.beginPath();
      g.moveTo(palm[0] + d, palm[1] - 2);
      g.lineTo(palm[0] + d * 1.1, palm[1] + 20);
      g.stroke();
    }
  }
  const folded = shape === 'fist' ? { at: [110, 137, 162], from: 96, to: 126 } : shape === 'point' ? { at: [122, 156], from: 114, to: 140 } : null;
  for (const x of folded?.at ?? []) {
    g.beginPath();
    g.moveTo(x, folded!.from);
    g.lineTo(x, folded!.to);
    g.stroke();
  }
}

export type Shoe = 'shoe' | 'heel' | 'slipper';
export const shoe = (kind: Shoe, colour: string): THREE.CanvasTexture =>
  once(`shoe ${kind} ${colour}`, () => painted(256, 160, (g) => drawShoe(g, kind, colour)));

function drawShoe(g: Ink, kind: Shoe, colour: string) {
  const shape = () => {
    g.beginPath();
    if (kind === 'slipper') g.ellipse(134, 104, 88, 38, 0, 0, TAU);
    else if (kind === 'heel') {
      g.moveTo(70, 40);
      g.bezierCurveTo(90, 30, 112, 40, 130, 66);
      g.bezierCurveTo(160, 98, 206, 96, 224, 116);
      g.bezierCurveTo(232, 134, 214, 138, 196, 138);
      g.lineTo(150, 138);
      g.bezierCurveTo(128, 136, 112, 112, 96, 96);
      g.lineTo(88, 138);
      g.lineTo(70, 138);
      g.closePath();
    } else {
      g.moveTo(66, 44);
      g.lineTo(122, 44);
      g.bezierCurveTo(128, 72, 160, 76, 196, 86);
      g.bezierCurveTo(232, 96, 236, 136, 214, 138);
      g.lineTo(62, 138);
      g.closePath();
    }
  };
  g.lineJoin = 'round';
  g.lineWidth = 20;
  g.strokeStyle = '#ffffff';
  shape();
  g.stroke();
  g.fillStyle = colour;
  shape();
  g.fill();
  g.save();
  shape();
  g.clip();
  g.fillStyle = 'rgba(255,255,255,.28)';
  oval(g, kind === 'heel' ? 196 : 180, 100, 30, 9, 0.2);
  g.fill();
  if (kind !== 'heel') {
    g.fillStyle = 'rgba(0,0,0,.28)';
    g.fillRect(40, 124, 220, 18);
  }
  g.restore();
}
