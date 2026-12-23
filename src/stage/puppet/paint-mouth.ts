import { type Ink, oval } from '../canvas';
import { clamp } from '../math';
import type { FaceState } from './moods';
import type { FaceStyle } from './paint-face';

const MOUTH_Y = 78;

export function paintMouth(g: Ink, c: FaceStyle, f: FaceState, t: number) {
  if (f.yawn > 0.12) return paintYawn(g, c, f.yawn);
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
      lips(0);
      if (c.rim) {
        g.strokeStyle = c.rim;
        g.lineWidth = 17;
        g.stroke();
      }
      g.strokeStyle = c.mouthLine;
      g.lineWidth = 8;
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

/** A mouth like the door of a barn, down to the little thing at the back of the throat. */
function paintYawn(g: Ink, c: FaceStyle, k: number) {
  const w = 40 + 66 * k, h = 24 + 104 * k, y = 40 + 74 * k;
  g.save();
  g.translate(0, y);
  if (c.lips || c.rim) {
    g.fillStyle = c.lips ?? c.rim!;
    oval(g, 0, 0, w + 13, h + 13);
    g.fill();
  }
  g.fillStyle = c.mouthLine;
  oval(g, 0, 0, w + 5, h + 5);
  g.fill();
  oval(g, 0, 0, w, h);
  g.clip();
  g.fillStyle = '#4b0a1a';
  g.fillRect(-w, -h, 2 * w, 2 * h);
  g.fillStyle = '#26040d';
  oval(g, 0, -h * 0.08, w * 0.6, h * 0.55);
  g.fill();
  g.fillStyle = '#c93a55';
  oval(g, 0, -h * 0.42, w * 0.11, h * 0.24);
  g.fill();
  g.fillStyle = '#ef6079';
  oval(g, 0, h * 0.88, w * 0.72, h * 0.52);
  g.fill();
  g.strokeStyle = 'rgba(120,20,45,.5)';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(0, h * 0.46);
  g.lineTo(0, h);
  g.stroke();
  g.fillStyle = '#fffdf7';
  g.beginPath();
  g.roundRect(-w * 0.62, -h - 12, w * 1.24, 12 + h * 0.24, 10);
  g.fill();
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
  if (c.rim) line(0, c.rim, 21);
  else line(4, c.mouthGlow, 17);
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
