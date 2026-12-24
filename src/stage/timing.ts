import { isLine, isMove, lineSeconds } from '../../shared/script';
import type { Beat, Move, ReadyScene } from '@shared/types';

/** When everything in a scene happens. Plain arithmetic, so it can be tested without a stage. */
export interface TimedBeat {
  index: number;
  beat: Beat;
  a: number;
  b: number; // seconds inside the scene
}

/** A move begins when this much of the line before it has been spoken … */
const MOVE_AFTER = 0.75;
/** … and the next line begins when this much of the move is done. */
const LINE_AFTER = 0.8;
/**
 * Inside of a model nobody can look at a caption and at a move at the same time, and the caption of one line may not stand
 * under the picture of the next one. So a move waits for the end of its line, and the next line comes a little earlier.
 */
const INSIDE = { move: 1, line: 0.6 };
/** A breath between two speakers, and between two sentences of the same one. */
const BREATH = 0.22, SAME = 0.12;
/** So long nobody talks when somebody yawns, even if the line itself is one short word. */
export const YAWN_SECONDS = 2.7;
/** Silence around the big moment, and how long it lasts. */
const HUSH = 0.7;
export const BIG_SECONDS = 2.5;

const MOVE_SECONDS: Record<string, number> = {
  enter: 1.3, leave: 1.2, go: 1.1, turn: 1.3, jump: 0.6, faint: 1.3, wake: 1.1, kneel: 0.8, shake: 1.1, nod: 0.7, hug: 1.4, push: 0.8,
  slap: 0.9, give: 1.3, strings: 2.2, show: 0.9, hide: 0.6, sign: 0.7, light: 0.9, spot: 0.8, thunder: 1.1, smoke: 1.2, petals: 1.2, pin: 2.6, link: 0.9,
  clear: 1.2, arrest: 1.2, sit: 1.3, stick: 1.1, fx: 1.6, wait: 1.1,
};
/** What needs longer than other effects before one has understood it. */
const FX_SECONDS: Record<string, number> = { open: 2.2, out: 1.9, foam: 2, drain: 2, bitten: 1.8, splash: 1.9 };
/** Moves of a paper model take a little longer: one has to see what happens. */
const RIG_SECONDS = 1.7;
/** A whole month in a hurry: nobody would see the shapes of the Moon come and go. */
const MONTH_SECONDS = 4.4;

/** Silence before the first and after the last beat of a scene, in seconds. */
export interface Gaps { head: number; tail: number }

export const moveSeconds = (m: Pick<Move, 'verb' | 'big'> & Partial<Pick<Move, 'args'>>, inside = false): number =>
  inside && m.verb === 'circle' && m.args?.[0] === 'moon' && (m.args[1] ?? 'full') === 'full' ? MONTH_SECONDS : m.big ? BIG_SECONDS : inside && m.verb !== 'wait' ? RIG_SECONDS : ((m.verb === 'fx' && FX_SECONDS[m.args?.[1] ?? '']) || (MOVE_SECONDS[m.verb] ?? 1.2));

export function timeBeats(scene: ReadyScene, gaps: Gaps): { beats: TimedBeat[]; length: number } {
  const clips = new Map(scene.clips.map((c) => [c.beat, c.seconds]));
  const beats: TimedBeat[] = [];
  const inside = scene.piece === 'inside', moveAfter = inside ? INSIDE.move : MOVE_AFTER, lineAfter = inside ? INSIDE.line : LINE_AFTER;
  let next = gaps.head; // when the next line may begin
  let nextMove = gaps.head;
  let end = gaps.head;
  let speaker = '';
  scene.beats.forEach((beat, index) => {
    if (isLine(beat)) {
      const seconds = clips.get(index) ?? lineSeconds(beat.text);
      const a = next + (speaker === '' ? 0 : speaker === beat.who ? SAME : BREATH);
      const b = a + seconds;
      beats.push({ index, beat, a, b });
      speaker = beat.who;
      nextMove = a + seconds * moveAfter;
      next = beat.gesture === 'yawn' ? Math.max(b, a + YAWN_SECONDS) : b;
      end = Math.max(end, next);
    } else if (isMove(beat)) {
      const seconds = moveSeconds(beat, inside);
      // Nobody talks into the big moment: it waits until everything is said and done.
      const a = beat.big ? end + HUSH : nextMove;
      const b = a + seconds;
      beats.push({ index, beat, a, b });
      nextMove = a + seconds * LINE_AFTER;
      next = beat.big ? b + HUSH * 0.6 : Math.max(next, a + seconds * lineAfter);
      if (beat.big) nextMove = next;
      end = Math.max(end, b);
    }
  });
  return { beats, length: end + gaps.tail };
}
