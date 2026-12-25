import type { FilmKind } from '@shared/words';
import type { Score, SoundDesk } from '../stage/api';
import { DeskClock } from './clock';
import { Duck } from './duck';
import { type Graph, wire } from './graph';
import { library } from './load';
import { mixed } from './mix';
import { Music } from './music';
import type { Noise, Tune } from './names';
import { Noises } from './noises';
import { insist } from './phone';
import { type LineOf, type Spoken, Voices } from './voices';

export interface Desk extends SoundDesk {
  voice(url: string, line?: LineOf): Promise<Spoken>;
  /** Loads the music of a film ahead. Without it the desk guesses from the first tune. */
  expect(kind: FilmKind | 'gentle'): void;
  /** Has to be called inside of a tap, or phones stay silent. Done when there is sound, or when there will be none. */
  unlock(): Promise<void>;
  volume(v: number): void;
  /** All of a short film at once, as it would sound on the stage, without a single tone from the speakers. */
  mix(score: Score): Promise<AudioBuffer | null>;
  /** `locked` also after an interruption that needs a new tap. `broken`: no sound here, the clock runs without it. */
  state(): 'locked' | 'on' | 'broken';
}

/** So long a device may take to begin with the sound. */
const START = 1.5;
/** An audio clock that says it runs and stands still: first a nudge, then the film goes on without sound. */
const STUCK = 1, LOST = 4;
const LOOK = 500; // ms

export function createDesk(base = '/sound/'): Desk {
  const wall = () => performance.now() / 1000;
  const clock = new DeskClock(wall), files = library(base);
  let graph: Graph<AudioContext> | null = null;
  let wished = false; // somebody has tapped: from now on there should be sound
  let broken = false;
  let loud = 1;
  let watch: ReturnType<typeof setInterval> | null = null;
  let moved = { at: 0, wall: 0, nudged: false }; // when the audio clock was last seen to move

  const live = () => graph;
  const duck = new Duck(clock, () => graph?.fader ?? null);
  const music = new Music(clock, live, files), noises = new Noises(clock, live, files), voices = new Voices(clock, live, duck, () => music.stay());

  const running = () => graph?.ctx.state === 'running';
  const resume = () => void graph?.ctx.resume().catch(() => {});

  /** Builds the wires, a second time when the first ones are dead. */
  const build = () => {
    const old = graph;
    const ctx = new AudioContext({ latencyHint: 'balanced' });
    graph = wire(ctx, loud);
    moved = { at: 0, wall: wall(), nudged: false };
    ctx.addEventListener('statechange', () => graph?.ctx === ctx && running() && heard());
    if (!old) return;
    void old.ctx.close().catch(() => {});
    clock.follow(ctx);
    music.rewire();
  };
  /** There is sound (again). */
  const heard = () => {
    if (!graph || (following === graph && !broken)) return;
    broken = false;
    following = graph;
    clock.follow(graph.ctx);
  };
  let following: Graph<AudioContext> | null = null;
  const giveUp = () => {
    if (broken) return;
    broken = true;
    clock.goAlone();
  };

  /** Phone calls, alarms and hidden pages stop the sound; browsers do not always bring it back by themselves. */
  const look = () => {
    if (!graph || !wished || document.hidden) return void (moved.wall = wall());
    const { ctx } = graph;
    if (!running()) {
      moved = { at: ctx.currentTime, wall: wall(), nudged: false };
      return resume();
    }
    if (ctx.currentTime !== moved.at) {
      moved = { at: ctx.currentTime, wall: wall(), nudged: false };
      return heard();
    }
    const still = wall() - moved.wall;
    if (still > LOST) giveUp();
    else if (still > STUCK && !moved.nudged) {
      moved.nudged = true;
      void ctx.suspend().then(resume, () => {});
    }
  };
  const seen = () => wished && !document.hidden && (moved.wall = wall(), resume());
  const listen = () => {
    if (watch) return;
    watch = setInterval(look, LOOK);
    document.addEventListener('visibilitychange', seen);
    for (const kind of ['pageshow', 'focus', 'pointerup', 'touchend', 'keydown']) addEventListener(kind, seen, { passive: true });
  };

  return {
    now: () => clock.now(),
    voice: (url, line) => voices.load(url, line),
    noise(name: Noise, at, gain = 1) {
      music.stay();
      noises.play(name, at, gain);
    },
    tune: (name: Tune | null, at) => music.tune(name, at),
    hush() {
      voices.hush();
      noises.hush();
      music.hush();
      duck.clear();
    },
    expect: (kind) => music.expect(kind),

    async unlock() {
      wished = true;
      try {
        insist();
        if (!graph || broken || graph.ctx.state === 'closed') build();
        // Everything that needs the tap happens before the first await.
        const { ctx } = graph!, blip = ctx.createBufferSource();
        blip.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
        blip.connect(ctx.destination);
        blip.start();
        resume();
      } catch {
        return giveUp(); // no Web Audio at all
      }
      listen();
      void files.get('noises').then(() => files.get('morning')).catch(() => {});
      const end = wall() + START;
      while (!running() && wall() < end) await new Promise((go) => setTimeout(go, 30));
      running() ? heard() : giveUp();
    },
    volume(v) {
      loud = Math.max(0, Math.min(1, v));
      graph?.volume.setTargetAtTime(loud, graph.ctx.currentTime, 0.03);
    },
    mix: (score) => mixed(score, files),
    state: () => (broken ? 'broken' : running() ? 'on' : 'locked'),
  };
}
