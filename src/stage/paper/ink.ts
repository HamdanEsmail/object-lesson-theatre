import { type Ink, canvas, inkOf, painted } from '../canvas';
import { hash } from '../math';
import { type Shape, readSvg } from './svg';

/**
 * Turns shapes into paper. Every shape is a sheet of its own: it throws a soft shadow on the sheets below it, catches the
 * light of the one lamp at the upper left on its edge, and has the grain of coloured cardboard.
 */
export function drawSvg(svg: string, height: number): HTMLCanvasElement {
  const { view, shapes } = readSvg(svg);
  const k = height / view.h, picture = canvas(view.w * k, height), g = inkOf(picture);
  for (const s of shapes) {
    g.setTransform(k, 0, 0, k, -view.x * k, -view.y * k);
    g.transform(...s.matrix);
    layer(g, s, height);
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = g.createPattern(grain(), 'repeat')!;
  g.fillRect(0, 0, picture.width, picture.height);
  g.globalCompositeOperation = 'source-over';
  return picture;
}

function layer(g: Ink, s: Shape, size: number): void {
  const path = new Path2D(s.d);
  const [a, b] = s.matrix, own = Math.max(0.02, Math.hypot(a, b) * (size / 200)); // pixels of one unit of this shape
  g.globalAlpha = s.opacity;
  g.lineWidth = s.width;
  g.lineCap = s.cap;
  g.lineJoin = 'round';
  const put = () => {
    if (s.fill) {
      g.fillStyle = s.fill;
      g.fill(path);
    }
    if (s.stroke && s.width > 0) {
      g.strokeStyle = s.stroke;
      g.stroke(path);
    }
  };
  if (s.opacity > 0.75) {
    // The shadow falls on the sheets below only, never beside the picture.
    g.globalCompositeOperation = 'source-atop';
    g.shadowColor = 'rgba(46,8,40,.42)';
    g.shadowBlur = size * 0.022;
    g.shadowOffsetX = size * 0.006;
    g.shadowOffsetY = size * 0.012;
    put();
    g.shadowColor = 'transparent';
    g.shadowBlur = g.shadowOffsetX = g.shadowOffsetY = 0;
  }
  g.globalCompositeOperation = 'source-over';
  put();
  const [l, t, r, d] = s.box, big = Math.max(r - l, d - t) * own;
  if (!s.fill || big < size * 0.05 || s.opacity < 0.75) return;
  // One light from the upper left, on every sheet.
  g.save();
  g.clip(path);
  const shine = g.createLinearGradient(l, t, r, d);
  shine.addColorStop(0, 'rgba(255,255,255,.30)');
  shine.addColorStop(0.45, 'rgba(255,255,255,0)');
  shine.addColorStop(0.6, 'rgba(60,10,60,0)');
  shine.addColorStop(1, 'rgba(60,10,60,.26)');
  g.fillStyle = shine;
  g.fillRect(l, t, r - l, d - t);
  const edge = (size * 0.007) / own;
  g.lineWidth = edge * 1.6;
  g.translate(edge * 0.6, edge * 0.8);
  g.strokeStyle = 'rgba(255,255,255,.55)';
  g.stroke(path);
  g.translate(-edge * 1.3, -edge * 1.7);
  g.strokeStyle = 'rgba(60,8,50,.20)';
  g.stroke(path);
  g.restore();
}

let tile: HTMLCanvasElement | null = null;
/** Fibres and specks, light and dark, always the same. */
function grain(): HTMLCanvasElement {
  return (tile ??= painted(256, 256, (g) => {
    for (let i = 0; i < 5200; i++) {
      g.fillStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(50,10,40,.055)';
      const long = 1 + hash(i + 0.7) * 3;
      g.fillRect(hash(i) * 256, hash(i + 0.3) * 256, long, 4.2 - long);
    }
  }));
}
