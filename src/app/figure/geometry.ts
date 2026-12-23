/** Finds the place for a face: the middle of the largest circle that fits into the scissors line. */
export interface Spot {
  x: number;
  y: number;
  r: number;
}

/** In pixels of the photo: outlines come in fractions, and a circle has to stay round. */
export function points(outline: readonly number[], width: number, height: number): [number, number][] {
  const all: [number, number][] = [];
  for (let i = 0; i + 1 < outline.length; i += 2) all.push([outline[i]! * width, outline[i + 1]! * height]);
  return all;
}

export function faceSpot(line: readonly [number, number][]): Spot {
  const xs = line.map((p) => p[0]), ys = line.map((p) => p[1]);
  let box = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  let best: Spot = { x: box.x + box.w / 2, y: box.y + box.h / 2, r: 0 };
  // A coarse look at everything, then two closer looks around the best place.
  for (let round = 0; round < 3; round++) {
    const steps = 14;
    for (let i = 0; i <= steps; i++) for (let j = 0; j <= steps; j++) {
      const x = box.x + (box.w * i) / steps, y = box.y + (box.h * j) / steps;
      const r = room(line, x, y);
      if (r > best.r) best = { x, y, r };
    }
    const w = box.w / 7, h = box.h / 7;
    box = { x: best.x - w / 2, y: best.y - h / 2, w, h };
  }
  return best;
}

/** How far it is from here to the nearest cut; 0 outside. */
function room(line: readonly [number, number][], x: number, y: number): number {
  let inside = false, near = Infinity;
  for (let i = 0, j = line.length - 1; i < line.length; j = i++) {
    const [ax, ay] = line[i]!, [bx, by] = line[j]!;
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    const dx = bx - ax, dy = by - ay, long = dx * dx + dy * dy;
    const t = long ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / long)) : 0;
    near = Math.min(near, Math.hypot(ax + dx * t - x, ay + dy * t - y));
  }
  return inside ? near : 0;
}

export const pathOf = (line: readonly [number, number][]): string =>
  `M${line.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
