import type { Step } from '@shared/types';

/** What `tools/record.mjs` keeps about the making of a film. Seconds count from the moment when the question arrived. */
export interface Making {
  curtain: number;
  steps: Work[];
  /** The play as Claude wrote it, before anybody objected. */
  play: string;
  /** Scenes that were written again: "BEFORE …", then "AFTER …". */
  repairs: string[];
}
export interface Work { key: string; partner: Step['partner']; note?: string; from: number; to: number }

export const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** Work of the same kind that overlaps becomes one bar. */
export function bars(steps: readonly Work[]): { from: number; to: number; many: number }[] {
  const all: { from: number; to: number; many: number }[] = [];
  for (const { from, to } of [...steps].sort((a, b) => a.from - b.from)) {
    const last = all.at(-1);
    if (last && from <= last.to) {
      last.to = Math.max(last.to, to);
      last.many++;
    } else all.push({ from, to, many: 1 });
  }
  return all;
}

/** The lines that belong to one scene, without its heading. */
export function sceneOf(play: string, name: string): string[] {
  const scene = play.split(/\n(?=SCENE: )/).find((s) => s.startsWith(`SCENE: ${name}`));
  return scene ? scene.trim().split('\n') : [];
}

export interface Change { was: string | null; now: string | null }

/** Line by line: what stayed, what was changed, what was added. A line that keeps its speaker is the same line in new words. */
export function changes(repair: string): Change[] {
  const [before = '', after = ''] = repair.split(/\nAFTER\n/).map((t) => t.replace(/^BEFORE\n/, '').trim());
  const was = before.split('\n'), now = after.split('\n'), out: Change[] = [];
  const speaker = (line: string) => line.split(' ')[0];
  let i = 0;
  for (const line of now) {
    if (i < was.length && (was[i] === line || speaker(was[i]!) === speaker(line))) out.push({ was: was[i++]!, now: line });
    else out.push({ was: null, now: line });
  }
  for (; i < was.length; i++) out.push({ was: was[i]!, now: null });
  return out;
}

/** Splits a line where two versions differ, so that only the new words are marked. */
export function differs(a: string, b: string): { head: string; was: string; now: string; tail: string } {
  let from = 0, end = 0;
  while (from < Math.min(a.length, b.length) && a[from] === b[from]) from++;
  while (end < Math.min(a.length, b.length) - from && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  // Whole words only.
  while (from > 0 && a[from - 1] !== ' ') from--;
  while (end > 0 && a[a.length - end] !== ' ') end--;
  return { head: a.slice(0, from), was: a.slice(from, a.length - end), now: b.slice(from, b.length - end), tail: a.slice(a.length - end) };
}
