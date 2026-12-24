import type { Line } from '@shared/types';
import type { Mood } from '@shared/words';
import { AUDIENCE } from '../../shared/words';
import { isLine } from '../../shared/script';
import type { Subject } from './camera';
import { clamp, hash, pulse, ramp, seedOf } from './math';
import type { Film, PieceContext } from './pieces/api';
import type { Puppet } from './puppet/body';
import { speak } from './puppet/face';
import { SLAM_HIT, gesticulate } from './puppet/gestures';
import { type FaceState, blink, mixFace, moodFace } from './puppet/moods';
import { both, hold, rest } from './puppet/pose';
import { strike } from './puppet/posture';
import { type TimedBeat, YAWN_SECONDS } from './timing';

/** How somebody takes what they hear, while they have nothing to say themselves. */
const REACTIONS: Partial<Record<Mood, Mood>> = {
  angry: 'scared', shocked: 'shocked', crying: 'sad', loving: 'loving', scared: 'puzzled', sly: 'puzzled', smug: 'grumpy', stern: 'scared',
  happy: 'happy', hurt: 'sad', sad: 'sad', proud: 'calm',
};
const SORROWS = new Set<Mood>(['sad', 'crying', 'hurt', 'scared']);
const INSIGHTS: Mood[] = ['shocked', 'proud', 'happy', 'smug'];
interface Mark { t: number; mood: Mood; strength: number }
/** A place on stage; `y` for those who stand on something. */
export interface Place { x: number; z: number; y?: number; /** 0 for those who sit. */ legs?: number; /** A desk stands in front of them. */ desk?: boolean }
interface Part extends Required<Place> { id: string; puppet: Puppet; marks: Mark[]; lines: { timed: TimedBeat; line: Line }[]; seed: number }

const before = moodFace('calm'), now = moodFace('calm');
/**
 * Faces are drawn fifteen times a second, as in a cartoon, while bodies move with every picture: each new face has to be
 * painted and sent to the graphics card. Everybody has their own beat, so that not all of them are due at once.
 */
const FACES = 15;
const beatOf = (u: number, seed: number): number => (Math.floor(u * FACES + (seed % 7) / 7) - (seed % 7) / 7) / FACES;

/**
 * Who stands where and plays what. Moods, looks, gestures and mouths follow from the lines; everybody who listens looks at
 * the speaker and reacts. Moves of the script are laid over it afterwards, by acts.ts.
 */
export class Performance {
  readonly parts: Part[];
  private readonly byId: Map<string, Part>;
  /** Overrules where somebody looks: a point in the world. */
  attention: { x: number; y: number; k: number } | null = null;

  /** Whom a line is about, by the number of its beat: whoever says it points there. */
  readonly about = new Map<number, string>();

  /** `pose`: everybody keeps one mood for the whole scene, as on a poster. */
  constructor(private readonly ctx: PieceContext, ids: readonly string[], places: readonly Place[], pose?: (id: string) => Mood) {
    this.parts = ids.flatMap((id, i) => {
      const puppet = ctx.film.actor(id);
      return puppet ? [{ id, puppet, y: 0, legs: 1, desk: false, ...places[i]!, marks: pose ? [{ t: -10, mood: pose(id), strength: 1 }] : this.score(id), lines: this.linesOf(id), seed: seedOf(id) }] : [];
    });
    this.byId = new Map(this.parts.map((p) => [p.id, p]));
  }
  part(id: string): Part | undefined {
    return this.byId.get(id);
  }

  private linesOf(id: string) {
    return this.ctx.beats.flatMap((timed) => (isLine(timed.beat) && timed.beat.who === id ? [{ timed, line: timed.beat }] : []));
  }

  private score(id: string): Mark[] {
    const own = this.linesOf(id);
    // They already feel what they are going to say.
    const marks: Mark[] = [{ t: -10, mood: own[0]?.line.mood ?? 'calm', strength: 0.55 }];
    for (const { beat, a, b } of this.ctx.beats) {
      if (!isLine(beat)) continue;
      if (beat.who === id) {
        marks.push({ t: a - 0.14, mood: beat.mood, strength: 1 }, { t: b + 1.2, mood: beat.mood, strength: 0.7 });
        continue;
      }
      if (!this.ctx.film.role(beat.who)) {
        // Nobody listens to a narrator without a face: first they wonder, then they see.
        if (this.ctx.film.gentle) continue;
        const pick = hash(seedOf(id) + a * 3), seen = INSIGHTS[Math.floor(pick * INSIGHTS.length)]!;
        marks.push({ t: a + 0.35 + pick * 0.5, mood: 'puzzled', strength: 0.7 }, { t: a + (b - a) * (0.55 + pick * 0.25), mood: seen, strength: 0.8 });
        continue;
      }
      const reaction = REACTIONS[beat.mood];
      const direct = beat.to === id || (!beat.to && this.ctx.beats.length < 9);
      const soon = own.some(({ timed }) => timed.a > a && timed.a - a < 1.4);
      if (this.ctx.film.gentle) {
        // who listens is sad with them, and otherwise simply there
        if (!soon) marks.push({ t: a + (b - a) * 0.3, mood: SORROWS.has(beat.mood) ? 'sad' : 'calm', strength: 0.6 });
        continue;
      }
      if (reaction && direct && !soon) marks.push({ t: a + (b - a) * 0.45, mood: reaction, strength: beat.to === id ? 0.85 : 0.55 });
    }
    return marks.toSorted((x, y) => x.t - y.t);
  }

  /** Brings everybody into the picture of second `u`. */
  pose(u: number): void {
    const speaker = this.speaking(u);
    for (const p of this.parts) this.poseOne(p, u, speaker);
  }

  private speaking(u: number): { line: Line; timed: TimedBeat } | null {
    let found: { line: Line; timed: TimedBeat } | null = null;
    for (const timed of this.ctx.beats) if (isLine(timed.beat) && u >= timed.a - 0.2) found = { line: timed.beat, timed };
    return found && u < found.timed.b + 1.5 ? found : null;
  }

  private poseOne(p: Part, u: number, speaker: { line: Line; timed: TimedBeat } | null) {
    const { pose, build } = p.puppet;
    rest(pose, build);
    pose.x = p.x;
    pose.z = p.z;
    pose.y = p.y;
    pose.legs = p.legs;
    let i = p.marks.length - 1;
    while (i > 0 && p.marks[i]!.t > u) i--;
    const mark = p.marks[i]!, last = p.marks[i - 1];
    const k = last ? ramp(u, mark.t, 0.24) : 1, q = beatOf(u, p.seed);
    if (last && k < 1) strike(last.mood, pose, build, u + p.seed, 9, (1 - k) * last.strength);
    strike(mark.mood, pose, build, u + p.seed, u - mark.t, k * mark.strength);
    if (last) {
      mixFace(moodFace(last.mood, before), moodFace(mark.mood, now), ramp(q, mark.t, 0.24), pose.mask);
      if (last.mood !== mark.mood) pose.squash += 0.07 * Math.sin(Math.PI * clamp((u - mark.t) / 0.3)); // a little jolt
    } else moodFace(mark.mood, pose.mask);

    // breathing, small life
    pose.squash += 0.013 * Math.sin(u * 2.3 + p.seed);
    pose.bend += 0.016 * Math.sin(u * 1.1 + p.seed);

    if (mark.mood === 'calm') this.wait(p, u, k);
    const own = p.lines.findLast(({ timed, line }) => u >= timed.a - 0.15 && u <= Math.max(timed.b, line.gesture === 'yawn' ? timed.a + YAWN_SECONDS : 0) + 0.6);
    const goal = own ? own.line.to ?? this.listener(p, own.timed) : speaker?.line.who;
    const target = goal && goal !== p.id && goal !== AUDIENCE ? this.byId.get(goal) : undefined;
    const to = target ? Math.sign(target.x - p.x) : 0;
    if (own) {
      const since = u - own.timed.a, long = own.timed.b - own.timed.a;
      const about = this.byId.get(this.about.get(own.timed.index) ?? '');
      if (own.line.gesture) gesticulate(own.line.gesture, pose, build, since, long, to);
      else if (about) gesticulate('point', pose, build, since, long, Math.sign(about.x - p.x));
      const loud = since >= 0 && since <= long ? this.ctx.loudness(own.timed.index, u) : 0;
      if (loud) speak(pose.mask, this.ctx.loudness(own.timed.index, q));
      pose.squash -= 0.035 * loud;
      pose.curl += 0.05 * loud;
    }
    this.look(p, pose.mask, target, to);
    if (speaker?.line.gesture === 'slam' && !own && !this.ctx.film.gentle) {
      // the floor shakes under everybody else
      const shock = pulse(u, speaker.timed.a + SLAM_HIT, 0.38);
      pose.y += 0.17 * shock;
      pose.squash -= 0.05 * shock;
      pose.mask.open += 0.25 * shock;
    }
    pose.ry += to * (own ? 0.2 : 0.13);
    pose.mask.open *= blink(q, p.seed);
  }

  /** Nobody waits with hanging arms: hands on the hips, folded, or one at the chin, each in their own way. */
  private wait({ puppet: { pose, build, seed } }: Part, u: number, k: number) {
    const sway = 0.02 * Math.sin(u * 1.2 + seed);
    if (seed % 4 === 0) both(pose, build, 'hip', 'fist', k, 1.1, 0.95, 0, sway);
    else if (seed % 4 === 1) both(pose, build, 'clasped', 'fist', k, 0.25, 0.6, 0, sway);
    else if (seed % 4 === 2) {
      hold(pose, build, 0, 'hip', 'fist', k, 1.1, 0.95);
      hold(pose, build, 1, 'chin', 'fist', k, 0.3, 0.6, 0, sway);
    } else both(pose, build, 'side', 'hang', k, 0, 0.3, 2 * sway);
  }

  /** Without a word about it, one speaks to the one who spoke last or speaks next. */
  private listener(p: Part, timed: TimedBeat): string | undefined {
    const others = this.ctx.beats.filter((b) => isLine(b.beat) && b.beat.who !== p.id && this.byId.has((b.beat as Line).who));
    const nearest = others.toSorted((a, b) => Math.abs(a.a - timed.a) - Math.abs(b.a - timed.a))[0];
    return nearest ? (nearest.beat as Line).who : undefined;
  }

  private look(p: Part, mask: FaceState, target: Part | undefined, to: number) {
    if (target) {
      const dy = p.puppet.build.face.y + p.puppet.build.legs - (target.puppet.build.face.y + target.puppet.build.legs);
      mask.lookX = to * 0.78;
      mask.lookY = clamp(dy * 0.35, -0.7, 0.7);
      mask.turn += to * 0.22;
    }
    const a = this.attention;
    if (a && a.k > 0) {
      const x = clamp((a.x - p.x) / 3, -0.9, 0.9), y = clamp((p.puppet.build.face.y + 0.4 - a.y) / 3, -0.8, 0.8);
      mask.lookX += (x - mask.lookX) * a.k;
      mask.lookY += (y - mask.lookY) * a.k;
    }
  }

  /** Whoever gets flat or small behind a desk climbs on something, so that the face can still be seen. */
  aboveTheDesk(): void {
    for (const { desk, puppet: { pose, build } } of this.parts) {
      const left = pose.scale * (1 - pose.squash) * (1 - 0.52 * pose.sag);
      if (desk) pose.y += Math.max(0, 0.9 - left) * (build.face.y - build.face.r);
    }
  }

  /** The place somebody takes up right now, for the camera. */
  subject(id: string): Subject | null {
    const p = this.byId.get(id);
    return p && !p.puppet.pose.hidden ? subjectOf(p.puppet) : null;
  }
  draw(u: number): void {
    const crowd = this.parts.filter((p) => !p.puppet.pose.hidden).length > 3;
    for (const p of this.parts) {
      p.puppet.crowd = crowd;
      p.puppet.draw(u);
    }
  }
}

export function subjectOf(puppet: Puppet): Subject {
  const { pose, build } = puppet, k = pose.scale;
  const lying = Math.abs(Math.sin(pose.rz)), up = 1 - lying, headDown = Math.cos(pose.rz) < 0;
  // whoever is stretched is taller than usual, whoever is squashed flat is low and wide; a mere twitch does not count
  const long = 1 + Math.max(0, -pose.squash - 0.1) - Math.max(0, pose.squash - 0.2), flat = Math.max(0, pose.squash - 0.2);
  const half = (build.width / 2) * k * (1 + flat * 0.55) + 0.3, tall = (build.height * long + build.legs * pose.legs) * k;
  const faceY = (build.face.y * long + build.legs * pose.legs) * k;
  return {
    x: pose.x - Math.sin(pose.rz) * tall * 0.5, z: pose.z, half: half * up + tall * 0.5 * lying + 0.1 + 0.4 * lying,
    feet: headDown ? pose.y - (tall + puppet.hat * k) * up : pose.y, top: pose.y + (headDown ? 0 : tall * up) + half * 2 * lying + (up > 0.9 && !headDown ? puppet.hat * k : 0),
    faceX: pose.x + build.face.x * k * up * (headDown ? -1 : 1) - Math.sin(pose.rz) * faceY + pose.bend * 0.35 * build.face.y * k,
    faceY: pose.y + (headDown ? -faceY : faceY) * up + (lying > 0.1 ? half * lying * 0.7 : 0), faceR: build.face.r * k, grain: puppet.grain / k,
  };
}

/** Side by side with a little air; on upright phones closer together and in two rows. */
export function lineUp(film: Film, ids: readonly string[], air = 0.55): Place[] {
  const narrow = film.world.aspect < 1;
  const widths = ids.map((id) => film.actor(id)?.build.width ?? 2);
  const gap = narrow ? air * 0.1 - 0.12 : air;
  const total = widths.reduce((a, b) => a + b, 0) + gap * (ids.length - 1);
  let x = -total / 2;
  return ids.map((_, i) => {
    const w = widths[i]!, at = x + w / 2;
    x += w + gap;
    return { x: at, z: ids.length > 2 && i % 2 ? -0.7 : 0.1 };
  });
}
