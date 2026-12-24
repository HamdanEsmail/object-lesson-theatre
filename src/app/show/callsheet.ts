import type { Step } from '@shared/types';

export interface Row {
  key: string;
  label: string;
  partner: Step['partner'];
  /** null while it is still being done. */
  seconds: number | null;
}

/** Many small steps (one for each scene) become one line each, so that the list stays short enough to read. */
const TOGETHER: { sort: RegExp; label(done: number, all: number): string }[] = [
  { sort: /^check-/, label: (done, all) => `Trying to prove it wrong: scene ${Math.min(done + 1, all)} of ${all}` },
  { sort: /^voice-/, label: (done, all) => `Learning the lines: scene ${Math.min(done + 1, all)} of ${all}` },
  { sort: /^draw-/, label: (_, all) => (all === 1 ? 'Cutting one more figure from paper' : `Cutting ${all} more figures from paper`) },
];

export function callSheet(steps: readonly Step[], scenes: number | null): Row[] {
  const rows: Row[] = [];
  const seconds = (all: readonly Step[]) =>
    all.some((s) => s.endedAt === null) ? null : (Math.max(...all.map((s) => s.endedAt!)) - Math.min(...all.map((s) => s.startedAt))) / 1000;
  for (const s of [...steps].sort((a, b) => a.startedAt - b.startedAt)) {
    const group = TOGETHER.find((g) => g.sort.test(s.key));
    if (!group) {
      rows.push({ key: s.key, label: s.label, partner: s.partner, seconds: seconds([s]) });
      continue;
    }
    const key = String(group.sort);
    if (rows.some((r) => r.key === key)) continue;
    const all = steps.filter((o) => group.sort.test(o.key));
    const many = Math.max(all.length, group.sort.source.includes('draw') ? 0 : (scenes ?? 0));
    const done = all.filter((o) => o.endedAt !== null).length;
    rows.push({ key, label: group.label(done, many), partner: s.partner, seconds: done < many ? null : seconds(all) });
  }
  return rows;
}

const READERS: Step['partner'][] = ['Firecrawl', 'TinyFish', 'Wikipedia'];
/** The places where something was read, as they arrive. Never what stands there: it could give the answer away. */
export const placesIn = (steps: readonly Step[]): string[] =>
  [...new Set(steps.filter((s) => READERS.includes(s.partner) && s.note).flatMap((s) => s.note!.split(',').map((p) => p.trim()).filter(Boolean)))];
