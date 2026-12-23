import { isLine } from '../../shared/script';
import type { ShotSize } from './camera';
import { clamp, hash } from './math';
import { type TimedBeat, YAWN_SECONDS } from './timing';

/** Which shot when: the part of a director that can be written down as rules. */
export interface Shot {
  a: number;
  b: number;
  size: ShotSize;
  /** Who has to be in the picture: ids of roles or papers. */
  who: string[];
  yaw: number;
  /** How the camera comes in: a cut, or a quick move from the shot before. */
  via: 'cut' | 'glide';
  /** The camera travels slowly until it is this close. */
  to?: ShotSize;
}

export interface Coverage {
  seed: number;
  /** Everybody on stage, from left to right. */
  cast: string[];
  /** Closer with every line. */
  tighten?: boolean;
  /** Shots with everybody only at the beginning: phones held upright are too narrow for them. */
  narrow?: boolean;
  /** Who moves in a move of the script, for its shot. Nobody: the whole stage. */
  subjects?: (beat: TimedBeat) => string[];
  /** Whom a line is about, when they are on stage. */
  about?: (beat: TimedBeat) => string | null;
  /** The paper that a move brings on stage for everybody to see. */
  shown?: (beat: TimedBeat) => string | null;
}

/** Somebody who has to be in the picture from `a` to `b`. */
export interface Must { who: string; a: number; b: number }

export const SHORTEST = 1.1;
/** See acts.ts: how long the big moment holds its breath. */
export const HOLD = 1.25;
/** When a move really happens. */
export const hitOf = (d: { a: number; big: boolean }): number => (d.big ? d.a + HOLD : d.a);
/** A sentence longer than this gets a second shot. */
const LONG = 4.2;
/** So long a paper that is new on stage stays in the picture, and for as long as somebody talks about it. */
const NEW = 3;
/** After somebody has come in or something has happened to them, one sees them for so long. */
const AFTER = 0.7;
/** A word that begins this much before a cut is not noticed. */
const BLINK = 0.06;
const SIZES: ShotSize[] = ['wide', 'full', 'medium', 'close', 'tight'];

export function cover(beats: readonly TimedBeat[], length: number, o: Coverage): Shot[] {
  const raw: Shot[] = [];
  const add = (a: number, size: ShotSize, who: string[], via: Shot['via'] = 'cut', to?: ShotSize) => {
    const present = who.filter((id) => id === '?' || id.length > 0);
    const yaw = present.length === 1 ? (hash(o.seed + raw.length * 3) - 0.5) * 0.5 : (hash(o.seed + raw.length) - 0.5) * 0.24;
    raw.push({ a, b: length, size, who: present.length ? present : o.cast, yaw, via, ...(to ? { to } : {}) });
  };
  /** On an upright phone everybody together would be tiny: two at a time, and first of all the two whom it concerns. */
  const crowded = (o.narrow ?? false) && o.cast.length > 2;
  const pair = (t: number): string[] => {
    const about = beats.filter((b) => isLine(b.beat) && o.cast.includes(b.beat.who)).toSorted((x, y) => Math.abs(x.a - t) - Math.abs(y.a - t));
    const first = about.find((b) => b.b > t + 0.2) ?? about[0], line = first && isLine(first.beat) ? first.beat : null;
    if (!line) return o.cast.slice(0, 2);
    const at = o.cast.indexOf(line.who), other = line.to && o.cast.includes(line.to) ? line.to : o.cast[at ? at - 1 : 1]!;
    return o.cast.filter((id) => id === line.who || id === other);
  };
  const everybody = (a: number, long = 0) => {
    if (!crowded) return add(a, 'full', o.cast);
    const pairs = [pair(a)];
    for (const id of o.cast) if (!pairs.flat().includes(id) && (pairs.length + 1) * 1.8 < long) {
      const i = o.cast.indexOf(id);
      pairs.push(i ? [o.cast[i - 1]!, id] : [id, o.cast[1]!]); // two who stand side by side
    }
    pairs.forEach((who, i) => add(a + (long / pairs.length) * i, i % 2 ? 'medium' : 'full', who));
  };
  if (o.cast.length > 1) everybody(0);
  else add(0, 'medium', o.cast);
  const lines = beats.filter((b) => isLine(b.beat) && o.cast.includes(b.beat.who));
  let spoken = 0, told = 0;
  for (const timed of beats) {
    const { beat, a, b } = timed;
    if (!isLine(beat)) {
      const who = o.subjects?.(timed) ?? [];
      if (beat.big) {
        // A slow push in, a held breath, and at the hit back again: one has to see all of it.
        add(Math.max(0, a - 0.5), who.length ? 'medium' : 'full', who, 'cut', who.length ? 'close' : 'medium');
        add(a + HOLD - 0.04, 'full', who);
      } else if (who.length) add(Math.max(0, a - 0.1), who.length > 1 ? 'medium' : 'full', who);
      continue;
    }
    if (!o.cast.includes(beat.who)) {
      // The narrator speaks: show them all, then somebody whom it concerns.
      everybody(a - 0.1, b - a);
      if (b - a > 2.6 && o.cast.length > 1 && !crowded) add(a + (b - a) * 0.52, 'close', [o.cast[told++ % o.cast.length]!], 'glide');
      continue;
    }
    const partner = beat.to && o.cast.includes(beat.to) ? [beat.to] : [], about = o.about?.(timed);
    const first = spoken++ === 0;
    let size: ShotSize = 'close';
    if (o.tighten) {
      const step = spoken / Math.max(2, lines.length);
      size = step < 0.34 ? 'medium' : step < 0.9 ? 'close' : 'tight';
      add(a - 0.12, size, first && partner.length && !o.narrow ? [beat.who, ...partner] : [beat.who]);
    } else if (about && !partner.includes(about)) {
      size = 'medium';
      add(a - 0.12, size, [beat.who, about]);
    } else if (first && partner.length && b - a > 2.4 && !o.narrow) {
      add(a - 0.12, 'medium', [beat.who, ...partner]);
      add(a + (b - a) * 0.5, 'close', [beat.who], 'glide');
    } else {
      // Seen from the waist up there is room for the one who listens; closer, a face has the picture to itself.
      const near = hash(o.seed + a) > 0.4;
      size = near ? 'close' : 'medium';
      add(a - 0.12, size, near || o.narrow ? [beat.who] : [beat.who, ...partner]);
    }
    if (b - a > LONG && !o.tighten) {
      // a look at both of them, then back
      if (partner.length) add(a + (b - a) * 0.52, 'medium', [beat.who, ...partner]);
      add(a + (b - a) * 0.52 + (partner.length ? 1.25 : 0), partner.length || size !== 'close' ? 'close' : 'medium', [beat.who]);
    }
  }
  const last = beats.at(-1);
  if (last && length - last.b > SHORTEST) everybody(last.b + 0.3);
  if (o.shown) keepNew(raw, beats, o.shown, o.cast);
  return vary(inSight(tidy(raw, length), musts(beats, o), o.cast));
}

/**
 * Whoever speaks is seen from the first word to the last, and whoever comes in, or has something done to them, is seen when
 * it happens and a moment longer.
 */
export const musts = (beats: readonly TimedBeat[], o: Pick<Coverage, 'cast' | 'subjects'>): Must[] =>
  beats.flatMap((timed, i): Must[] => {
    const { beat, a, b } = timed;
    if (isLine(beat)) return o.cast.includes(beat.who) ? [{ who: beat.who, a, b: beat.gesture === 'yawn' ? Math.max(b, a + YAWN_SECONDS) : b }] : [];
    if (beat.verb === 'link') return [];
    // Whoever goes is let go, and what happens next has a picture of its own.
    const next = beats[i + 1], until = beat.verb === 'leave' || beat.verb === 'hide' ? a + (b - a) / 2 : next && !isLine(next.beat) ? Math.min(b + AFTER, next.a - 0.12) : b + AFTER;
    return (o.subjects?.(timed) ?? []).filter((id) => !id.startsWith('pin:')).map((who) => ({ who, a: hitOf({ a, big: beat.big }), b: until }));
  });

/** The last word on every list of shots: a new shot, or a wider one, wherever somebody would be missed. */
export function inSight(shots: readonly Shot[], must: readonly Must[], cast: readonly string[]): Shot[] {
  const out: Shot[] = [];
  const keep = (shot: Shot) => {
    const before = out.at(-1);
    if (before && before.size === shot.size && before.who.join() === shot.who.join()) before.b = shot.b;
    else out.push(shot);
  };
  const queue = shots.map((s) => ({ ...s }));
  for (let shot = queue.shift(); shot; shot = queue.shift()) {
    const { a, b, who } = shot, here = must.filter((m) => m.a < b - BLINK && m.b > a + BLINK), missed = here.filter((m) => !who.includes(m.who));
    if (!missed.length) {
      keep(shot);
      continue;
    }
    const before = out.at(-1), said = Math.max(...here.map((m) => m.b));
    // A card can wait until the sentence is finished.
    if (before && who.every((id) => id.startsWith('pin:')) && said - a < SHORTEST && b - said > SHORTEST && here.every((m) => before.who.includes(m.who))) {
      before.b = said;
      keep({ ...shot, a: said });
      continue;
    }
    // Where somebody else becomes important there is a cut, if one can read what comes before and after it.
    const cut = here.flatMap((m) => [m.a - 0.12, m.b + 0.05]).filter((t) => t - a >= SHORTEST && b - t >= SHORTEST).toSorted((x, y) => x - y)[0];
    if (cut !== undefined) {
      queue.unshift({ ...shot, b: cut }, { ...shot, a: cut, via: 'cut' });
      continue;
    }
    // Cards and papers stay, and so does everybody who was there before it began.
    const people = [...new Set(here.map((m) => m.who))], early = Math.min(...here.map((m) => m.a)) > a + 0.3;
    const whole = [...people, ...who.filter((id) => (early || !cast.includes(id)) && !people.includes(id))];
    delete shot.to;
    keep({ ...shot, who: whole, via: 'cut', size: whole.length > 2 ? 'full' : whole.length > 1 || shot.size === 'full' || shot.size === 'wide' ? 'medium' : shot.size });
  }
  return out;
}

/** What has just been put on stage is what the talk is about: every shot shows it, together with whoever speaks. */
function keepNew(raw: Shot[], beats: readonly TimedBeat[], shown: NonNullable<Coverage['shown']>, cast: readonly string[]): void {
  for (const move of beats) {
    const paper = shown(move);
    if (!paper) continue;
    const from = move.a - 0.1, talk = beats.find((b) => isLine(b.beat) && b.b > move.a + 0.3), until = Math.max(move.a + NEW, talk && talk.a < move.a + 1 ? talk.b : 0);
    for (const shot of raw) {
      if (shot.a <= from || shot.a >= until || shot.who.includes(paper) || shot.who.some((id) => id.startsWith('pin:'))) continue;
      const alone = shot.who.length < cast.length || cast.length === 1;
      Object.assign(shot, { who: [...(alone ? shot.who.slice(0, 1) : shot.who), paper], size: alone ? 'medium' : 'full', via: 'cut' });
      delete shot.to;
    }
  }
}

const replace = (before: Shot, { size, who, yaw, to }: Shot) => {
  delete before.to;
  Object.assign(before, { size, who, yaw, ...(to ? { to } : {}) });
};

/** Ends every shot where the next begins, and drops the ones nobody could read. */
function tidy(raw: Shot[], length: number): Shot[] {
  const out: Shot[] = [];
  for (const shot of raw.toSorted((x, y) => x.a - y.a)) {
    const a = clamp(shot.a, 0, length);
    const before = out.at(-1);
    if (before && a - before.a < SHORTEST) {
      // The later one matters more, unless it would only be a repetition.
      if (out.length > 1) replace(before, shot);
      else if (a > 0.6) out.push({ ...shot, a: before.a + SHORTEST });
      else replace(before, shot);
    } else if (before && before.size === shot.size && before.who.join() === shot.who.join()) continue;
    else out.push({ ...shot, a });
  }
  while (out.length > 1 && length - out.at(-1)!.a < SHORTEST) out.pop();
  out.forEach((shot, i) => (shot.b = out[i + 1]?.a ?? length));
  return out;
}

/** Never three pictures of the same size in a row. */
function vary(shots: Shot[]): Shot[] {
  for (let i = 2; i < shots.length; i++) {
    const { size, who } = shots[i]!;
    if (shots[i - 1]!.size !== size || shots[i - 2]!.size !== size) continue;
    const at = SIZES.indexOf(size);
    shots[i]!.size = who.length > 1 ? (size === 'medium' ? 'full' : 'medium') : SIZES[at >= 3 ? at - 1 : at + 1]!;
  }
  return shots;
}

export const shotAt = (shots: readonly Shot[], u: number): number => {
  for (let i = shots.length - 1; i > 0; i--) if (u >= shots[i]!.a) return i;
  return 0;
};
