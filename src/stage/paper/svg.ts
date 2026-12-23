import { type Step, pathBox, readPath, writePath } from './path';

/**
 * The only door through which a drawing gets on stage, also one that Claude has made for a visitor. The text is read here,
 * by hand, into a list of shapes and is never given to the browser as a document: nothing in it can load, link, run or
 * write anything. What is not in the lists below does not exist.
 *
 * Shapes: path, circle, ellipse, rect, line, polyline, polygon, inside of svg and g.
 * Attributes: their geometry, fill, stroke, stroke-width, stroke-linecap, opacity, transform (translate, rotate, scale).
 */
export type Matrix = [number, number, number, number, number, number];
export interface Shape {
  d: string;
  /** Box of the shape in its own coordinates: left, top, right, bottom. */
  box: [number, number, number, number];
  matrix: Matrix;
  fill: string | null;
  stroke: string | null;
  width: number;
  cap: 'butt' | 'round' | 'square';
  opacity: number;
}
export interface Drawing {
  view: { x: number; y: number; w: number; h: number };
  shapes: Shape[];
}

type Attributes = Record<string, string>;
interface Style { matrix: Matrix; fill: string | null; stroke: string | null; width: number; cap: Shape['cap']; opacity: number }

const LONGEST = 80_000, MOST_SHAPES = 400, DEEPEST = 24;
const TAG = /<(\/?)([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;
const ATTRIBUTE = /([a-zA-Z][\w:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
const COLOUR = /^(?:#[0-9a-f]{3}|#[0-9a-f]{4}|#[0-9a-f]{6}|#[0-9a-f]{8}|rgba?\([\d\s,.%/]{5,40}\)|[a-z]{3,22})$/i;

export function readSvg(text: string): Drawing {
  const drawing: Drawing = { view: { x: 0, y: 0, w: 200, h: 200 }, shapes: [] };
  const clean = text.slice(0, LONGEST).replace(/<!--[\s\S]*?(?:-->|$)|<!\[CDATA\[[\s\S]*?(?:\]\]>|$)/g, '');
  const styles: Style[] = [{ matrix: [1, 0, 0, 1, 0, 0], fill: '#000000', stroke: null, width: 1, cap: 'butt', opacity: 1 }];
  /** The name of the unknown element we are in; everything in it is skipped. */
  let shut = '', depth = 0;
  for (const [, end, name, inner, alone] of clean.matchAll(TAG)) {
    if (shut) {
      if (name === shut && !alone) depth += end ? -1 : 1;
      if (depth === 0) shut = '';
      continue;
    }
    const holder = name === 'svg' || name === 'g';
    if (end) {
      if (holder && styles.length > 1) styles.pop();
      continue;
    }
    const a = attributes(inner ?? '');
    if (holder) {
      if (name === 'svg' && styles.length === 1) drawing.view = viewOf(a) ?? drawing.view;
      if (!alone && styles.length < DEEPEST) styles.push(dress(styles.at(-1)!, a));
      else if (!alone) [shut, depth] = [name!, 1];
      continue;
    }
    const steps = OUTLINES[name!]?.(a);
    if (!steps) {
      if (!alone && !OUTLINES[name!]) [shut, depth] = [name!, 1];
      continue;
    }
    const style = dress(styles.at(-1)!, a), { fill, stroke, width, opacity } = style;
    if (steps.length < 2 || opacity <= 0 || (!fill && !(stroke && width > 0))) continue;
    if (drawing.shapes.length >= MOST_SHAPES) break;
    drawing.shapes.push({ ...style, d: writePath(steps), box: pathBox(steps) });
  }
  return drawing;
}

function attributes(text: string): Attributes {
  const found: Attributes = Object.create(null) as Attributes;
  for (const [, name, a, b] of text.matchAll(ATTRIBUTE)) found[name!] ??= (a ?? b ?? '').trim();
  return found;
}

const number = (text: string | undefined, fallback = 0): number => {
  const v = parseFloat(text ?? '');
  return Number.isFinite(v) && Math.abs(v) < 1e5 ? v : fallback;
};
const numbers = (text = ''): number[] => (text.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? []).slice(0, 1200).map((v) => number(v));

function viewOf(a: Attributes): Drawing['view'] | null {
  const [x, y, w, h] = numbers(a.viewBox);
  if (w && h && w > 0 && h > 0 && w / h < 12 && h / w < 12) return { x: x!, y: y!, w, h };
  const [width, height] = [number(a.width), number(a.height)];
  return width > 0 && height > 0 ? { x: 0, y: 0, w: width, h: height } : null;
}

/** What a shape inherits and what it says about itself. */
function dress(from: Style, a: Attributes): Style {
  const colour = (word: string | undefined, before: string | null) =>
    word === undefined || word === 'inherit' ? before : COLOUR.test(word) && word !== 'none' && word !== 'transparent' ? word : null;
  const cap = a['stroke-linecap'];
  return {
    matrix: a.transform ? times(from.matrix, readTransform(a.transform)) : from.matrix,
    fill: colour(a.fill, from.fill), stroke: colour(a.stroke, from.stroke),
    width: Math.max(0, number(a['stroke-width'], from.width)),
    cap: cap === 'round' || cap === 'square' || cap === 'butt' ? cap : from.cap,
    opacity: from.opacity * Math.min(1, Math.max(0, number(a.opacity, 1))),
  };
}

export const times = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];

export function readTransform(text: string): Matrix {
  let m: Matrix = [1, 0, 0, 1, 0, 0];
  for (const [, name, inside] of text.slice(0, 600).matchAll(/([a-z]+)\s*\(([^()]*)\)/gi)) {
    const [a = 0, b, c] = numbers(inside);
    if (name === 'translate') m = times(m, [1, 0, 0, 1, a, b ?? 0]);
    else if (name === 'scale') m = times(m, [a, 0, 0, b ?? a, 0, 0]);
    else if (name === 'rotate') {
      const cos = Math.cos((a * Math.PI) / 180), sin = Math.sin((a * Math.PI) / 180);
      m = times(times(times(m, [1, 0, 0, 1, b ?? 0, c ?? 0]), [cos, sin, -sin, cos, 0, 0]), [1, 0, 0, 1, -(b ?? 0), -(c ?? 0)]);
    }
  }
  return m;
}

const ring = (x: number, y: number, rx: number, ry: number): Step[] | null =>
  rx > 0 && ry > 0 ? [['M', x - rx, y], ['A', rx, ry, 0, 1, 1, x + rx, y], ['A', rx, ry, 0, 1, 1, x - rx, y], ['Z']] : null;
const corners = (text: string | undefined, shut: boolean): Step[] | null => {
  const n = numbers(text), steps: Step[] = [];
  for (let i = 0; i + 1 < n.length; i += 2) steps.push([i ? 'L' : 'M', n[i]!, n[i + 1]!]);
  return steps.length > 1 ? [...steps, ...(shut ? [['Z'] as Step] : [])] : null;
};
const OUTLINES: Record<string, (a: Attributes) => Step[] | null> = {
  path: (a) => readPath(a.d ?? ''),
  circle: (a) => ring(number(a.cx), number(a.cy), number(a.r), number(a.r)),
  ellipse: (a) => ring(number(a.cx), number(a.cy), number(a.rx), number(a.ry)),
  line: (a) => [['M', number(a.x1), number(a.y1)], ['L', number(a.x2), number(a.y2)]],
  polyline: (a) => corners(a.points, false),
  polygon: (a) => corners(a.points, true),
  rect(a) {
    const [x, y, w, h] = [number(a.x), number(a.y), number(a.width), number(a.height)];
    if (w <= 0 || h <= 0) return null;
    const rx = Math.min(w / 2, Math.max(0, number(a.rx, number(a.ry)))), ry = Math.min(h / 2, Math.max(0, number(a.ry, rx)));
    if (!rx || !ry) return [['M', x, y], ['H', x + w], ['V', y + h], ['H', x], ['Z']];
    return [
      ['M', x + rx, y], ['H', x + w - rx], ['A', rx, ry, 0, 0, 1, x + w, y + ry], ['V', y + h - ry], ['A', rx, ry, 0, 0, 1, x + w - rx, y + h],
      ['H', x + rx], ['A', rx, ry, 0, 0, 1, x, y + h - ry], ['V', y + ry], ['A', rx, ry, 0, 0, 1, x + rx, y], ['Z'],
    ];
  },
};
Object.setPrototypeOf(OUTLINES, null);
