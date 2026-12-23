/** Reads the `d` of a path letter by letter. What comes out contains nothing but known commands and finite numbers. */

export type Step = [command: 'M' | 'L' | 'H' | 'V' | 'C' | 'S' | 'Q' | 'T' | 'A' | 'Z', ...numbers: number[]];

const TAKES: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
const NUMBER = /^[\s,]*([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/i;
const MOST_STEPS = 600, FAR = 1e5;

/** Everything in absolute coordinates. Stops at the first thing that is not a path, as browsers do. */
export function readPath(d: string): Step[] {
  const steps: Step[] = [];
  let rest = d.slice(0, 12_000), x = 0, y = 0, startX = 0, startY = 0, command = '';
  while (steps.length < MOST_STEPS) {
    rest = rest.replace(/^[\s,]+/, '');
    if (!rest) break;
    if (/^[a-z]/i.test(rest)) {
      command = rest[0]!;
      rest = rest.slice(1);
    } else if (command === 'M' || command === 'm') command = command === 'M' ? 'L' : 'l';
    else if (command.toUpperCase() === 'Z') break;
    const upper = command.toUpperCase(), takes = TAKES[upper];
    if (takes === undefined || (!steps.length && upper !== 'M')) break;
    const n: number[] = [];
    while (n.length < takes) {
      // the two flags of an arc may be written without a space behind them
      const flag = upper === 'A' && (n.length === 3 || n.length === 4) ? /^[\s,]*([01])/.exec(rest) : NUMBER.exec(rest);
      const value = Number(flag?.[1]);
      if (!flag || !Number.isFinite(value) || Math.abs(value) > FAR) return steps;
      n.push(value);
      rest = rest.slice(flag[0].length);
    }
    const near = command !== upper;
    if (upper === 'Z') [x, y] = [startX, startY];
    else if (upper === 'H') x = n[0] = n[0]! + (near ? x : 0);
    else if (upper === 'V') y = n[0] = n[0]! + (near ? y : 0);
    else {
      const from = upper === 'A' ? 5 : 0;
      if (near) for (let i = from; i < n.length; i++) n[i]! += (i - from) % 2 ? y : x;
      [x, y] = [n.at(-2)!, n.at(-1)!];
      if (upper === 'M') [startX, startY] = [x, y];
    }
    steps.push([upper as Step[0], ...n]);
  }
  return steps;
}

export const writePath = (steps: readonly Step[]): string => steps.map(([c, ...n]) => c + n.map((v) => +v.toFixed(3)).join(' ')).join('');

/** A box around all points of a path, control points included: [left, top, right, bottom]. */
export function pathBox(steps: readonly Step[]): [number, number, number, number] {
  let [l, t, r, b] = [Infinity, Infinity, -Infinity, -Infinity], x = 0, y = 0;
  const see = (px: number, py: number) => ([l, t, r, b] = [Math.min(l, px), Math.min(t, py), Math.max(r, px), Math.max(b, py)]);
  for (const [c, ...n] of steps) {
    if (c === 'Z') continue;
    if (c === 'H') x = n[0]!;
    else if (c === 'V') y = n[0]!;
    else if (c === 'A') {
      const [rx, ry] = [Math.abs(n[0]!), Math.abs(n[1]!)], half = Math.hypot(n[5]! - x, n[6]! - y) / 2;
      const [mx, my] = [(x + n[5]!) / 2, (y + n[6]!) / 2];
      see(mx - Math.max(Math.min(rx, half), 0), my - Math.min(ry, half));
      see(mx + Math.min(rx, half), my + Math.min(ry, half));
      if (n[3] || half >= rx * 0.99) (see(mx - rx, my - ry), see(mx + rx, my + ry));
      [x, y] = [n[5]!, n[6]!];
    } else {
      for (let i = 0; i + 1 < n.length; i += 2) see(n[i]!, n[i + 1]!);
      [x, y] = [n.at(-2)!, n.at(-1)!];
    }
    see(x, y);
  }
  return l > r ? [0, 0, 0, 0] : [l, t, r, b];
}
