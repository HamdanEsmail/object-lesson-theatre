import type { Header, Line } from '@shared/types';
import { isLine } from '../../shared/script';
import type { Cam, Cue } from './api';
import { type Subject, project } from './camera';
import { oval, rimmed } from './canvas';
import { HudCard } from './hud';
import { clamp, ease, ramp } from './math';
import type { TimedBeat } from './timing';
import type { World } from './world';

/** Somebody or something that a line names. With this one understands the story without sound: what is said is also seen. */
export interface Mention { index: number; who: string; id: string; a: number; b: number }

/** Words that say too little to be somebody's name. */
const EMPTY = new Set(['the', 'big', 'mr', 'mrs', 'miss', 'old', 'little', 'baby', 'uncle', 'aunt', 'captain', 'doctor', 'king', 'queen', 'and', 'you', 'your']);
const wordsOf = (text: string) => text.toLowerCase().split(/[^\p{L}]+/u).filter((w) => w.length > 2 && !EMPTY.has(w));

/** The words by which somebody is called, except those that several share. What a role really is stays secret. */
function calls(header: Header): Map<string, string> {
  const found = new Map<string, string>(), twice = new Set<string>();
  const add = (id: string, words: string[]) => {
    for (const w of new Set(words)) {
      if (found.has(w) && found.get(w) !== id) twice.add(w);
      else found.set(w, id);
    }
  };
  for (const r of header.cast) add(r.id, [...wordsOf(r.name), ...(/^the \p{L}+$/u.test(r.part) ? wordsOf(r.part) : [])]);
  for (const p of header.papers) {
    const last = wordsOf(p.label).at(-1);
    if (last && !found.has(last)) add(p.id, [last]);
  }
  for (const w of twice) found.delete(w);
  return found;
}

export function mentionsOf(beats: readonly TimedBeat[], header: Header): Mention[] {
  const names = calls(header), out: Mention[] = [];
  for (const { beat, index, a, b } of beats) {
    if (!isLine(beat)) continue;
    const { text, who } = beat as Line, seen = new Set<string>([who]);
    for (const m of text.matchAll(/\p{L}+/gu)) {
      const word = m[0].toLowerCase(), id = names.get(word) ?? names.get(word.replace(/s$/, ''));
      if (!id || seen.has(id)) continue;
      seen.add(id);
      out.push({ index, who, id, a: a + (b - a) * (m.index / text.length) - 0.12, b: 0 });
    }
  }
  return out;
}

/** The thought bubbles of a scene: one for everything that is named and not on stage. */
export class Bubbles {
  readonly cues: Cue[];
  private readonly cards: { m: Mention; at: { from: number; x: number; y: number; card: HudCard }[] }[];
  constructor(private readonly world: World, mentions: readonly Mention[], private readonly picture: (id: string) => HTMLCanvasElement) {
    const shown = mentions.map((m, i) => ({ ...m, b: Math.min(m.a + 2.2, (mentions[i + 1]?.a ?? Infinity) - 0.05) })).filter((m) => m.b - m.a > 0.7);
    this.cards = shown.map((m) => ({ m, at: [] }));
    this.cues = shown.map((m) => ({ t: m.a, noise: 'pop', gain: 0.5 }));
  }
  /** Finds a free place in each shot: away from every face, near the head of whoever speaks. Done once, before the scene begins. */
  settle(shots: readonly { a: number; b: number }[], look: (shot: number) => Cam, stand: (u: number) => { who: string; s: Subject }[]) {
    const { aspect } = this.world, narrow = aspect < 1, wide = this.size;
    for (const { m, at } of this.cards) {
      const painted = new Map<boolean, HudCard>();
      shots.forEach((shot, i) => {
        if (shot.b <= m.a || shot.a >= m.b) return;
        const cam = look(i), all = stand(Math.max(m.a, shot.a) + 0.2);
        const faces = all.map(({ who, s }) => {
          const [x, y] = project(cam, aspect, [s.faceX, s.faceY, s.z]), [, top] = project(cam, aspect, [s.faceX, s.faceY + s.faceR, s.z]);
          return { who, x, y, r: Math.abs(y - top) * 1.25 };
        });
        const own = faces.find((f) => f.who === m.who) ?? { x: 0.5, y: 0.45, r: 0 };
        let best = { cost: Infinity, x: 0.8, y: 0.22 };
        for (const x of narrow ? [0.2, 0.5, 0.8] : [0.13, 0.27, 0.4, 0.5, 0.6, 0.73, 0.87]) {
          for (const y of narrow ? [0.14, 0.24] : [0.21, 0.32]) {
            // measured in heights of the picture
            const over = faces.reduce((n, f) => n + Math.max(0, f.r + (wide * aspect) / 2 - Math.hypot((x - f.x) * aspect, y - f.y)), 0);
            const cost = over * 8 + Math.hypot((x - own.x) * aspect, y - own.y) + (Math.abs(x - own.x) < 0.04 ? 0.1 : 0);
            if (cost < best.cost) best = { cost, x, y };
          }
        }
        const right = best.x > own.x, card = painted.get(right) ?? new HudCard(this.world, bubble(this.picture(m.id), right), 560);
        painted.set(right, card);
        at.push({ from: shot.a, x: best.x, y: best.y, card });
      });
    }
  }
  private get size(): number {
    return this.world.aspect < 1 ? 0.34 : 0.21;
  }
  draw(u: number): void {
    for (const { m, at } of this.cards) {
      const k = ramp(u, m.a, 0.3, ease.back) * (1 - ramp(u, m.b - 0.18, 0.18, ease.in)), place = at.findLast((p) => u >= p.from) ?? at[0];
      if (k <= 0 || !place) continue;
      place.card.set({ x: clamp(place.x, 0.1, 0.9), y: place.y + 0.006 * Math.sin(u * 2.4), w: this.size, tall: 0.5, k, rz: 0.03 * Math.sin(u * 1.7) });
    }
  }
}

/** A cloud of paper with a picture in it. The little clouds lead down to the head; `right`: the head is on the left. */
function bubble(picture: HTMLCanvasElement, right: boolean): HTMLCanvasElement {
  return rimmed(460, 430, (g) => {
    if (right) {
      g.translate(460, 0);
      g.scale(-1, 1);
    }
    g.fillStyle = '#fffdf6';
    for (const [x, y, r] of [[120, 160, 92], [220, 110, 98], [330, 140, 100], [350, 220, 84], [230, 240, 102], [130, 232, 80], [340, 340, 30], [388, 392, 17]] as const) {
      oval(g, x, y, r, r);
      g.fill();
    }
    if (right) {
      g.translate(460, 0);
      g.scale(-1, 1);
    }
    const k = Math.min(250 / picture.width, 220 / picture.height), w = picture.width * k, h = picture.height * k;
    g.drawImage(picture, 230 - w / 2, 176 - h / 2, w, h);
  }, 9, '#3a2140');
}
