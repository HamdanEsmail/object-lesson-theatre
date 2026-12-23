import type { ReadyScene } from '@shared/types';
import { isLine } from '../../shared/script';
import type { SoundDesk, StageEvents, Theatre } from './api';
import { Clock } from './clock';
import { type Production, produce } from './film';
import { loadFonts } from './fonts';
import { clamp } from './math';
import { type Reel, type Voice, captionAt, project, stage } from './reel';
import { TableTop } from './tabletop';
import { timeBeats } from './timing';
import { STAGINGS } from './pieces';
import { World } from './world';

/** A little ahead, so that the sound desk can plan. */
const SOON = 0.06;
/** Seconds for the curtain between two scenes when the next one is late. */
const SHUT = 0.7;
/** A voice that has not arrived after this time is replaced by its caption. */
const PATIENCE = 9;

/**
 * The theatre: shows the table, then plays the film. Scenes come one by one while the writer is still at work; they are
 * prepared in the background and played by number.
 */
export function createTheatre(canvas: HTMLCanvasElement, desk: SoundDesk, events: StageEvents, o: { calm: boolean }): Theatre {
  const world = new World(canvas, { shadows: Math.min(canvas.clientWidth, canvas.clientHeight) < 500 ? 1024 : 2048 });
  const clock = new Clock(() => desk.now());
  const scenes = new Map<number, ReadyScene>();
  const reels = new Map<number, Promise<Reel>>();
  let top: TableTop | null = null;
  let film: Production | null = null;
  let reel: Reel | null = null;
  let end = Infinity;
  let wanted = 0; // number of the scene that plays or is waited for
  let playing = false;
  let toBed = Infinity; // when the table is asleep again and the film may begin
  let open = true;
  let voting = false;
  let shutSince: number | null = null; // the interval curtain closes, on the desk's clock
  let said = '';
  let stops: (() => void)[] = [];

  /** The table lives before anybody has touched the page, and until then the clock of the sound stands still. */
  const wall = () => performance.now() / 1000;

  // ---------------------------------------------------------------- preparing

  const loadVoices = async (scene: ReadyScene) => {
    const late = new Promise<null>((done) => setTimeout(done, PATIENCE * 1000, null));
    const found = await Promise.all(scene.clips.map(async (c): Promise<[number, Voice] | null> => {
      const voice = await Promise.race([desk.voice(c.url).catch(() => null), late]);
      return voice && [c.beat, voice];
    }));
    return new Map(found.filter((v) => v !== null));
  };
  const prepare = (n: number): Promise<Reel> | null => {
    const scene = scenes.get(n), made = reels.get(n);
    if (made || !scene || !film || scene.skip) return made ?? null;
    const production = film;
    const next = loadVoices(scene).then((voices) => {
      const ready = stage(production, scene, voices);
      production.veil(); // what was tried out while preparing must not be seen
      world.warm();
      return ready;
    });
    reels.set(n, next);
    return next;
  };

  // ---------------------------------------------------------------- playing

  const hush = () => {
    stops.forEach((stop) => stop());
    stops = [];
    desk.hush();
  };
  /** Starts the picture and plans everything that can be heard from second `u` on. */
  const roll = (r: Reel, from: number) => {
    hush();
    clock.run(from - SOON);
    for (const { index, a } of r.beats) if (a >= from) {
      const stop = r.voices.get(index)?.play(clock.at(a));
      if (stop) stops.push(stop);
    }
    // Music that began before this moment goes on.
    const tune = r.staging.cues.findLast((c) => c.tune !== undefined && c.t < from);
    if (tune) desk.tune(tune.tune ?? null, clock.at(from));
    for (const c of r.staging.cues) {
      if (c.t < from) continue;
      if (c.tune !== undefined) desk.tune(c.tune, clock.at(c.t));
      if (c.noise) desk.noise(c.noise, clock.at(c.t), c.gain ?? 1);
    }
  };

  const finish = () => {
    playing = false;
    clock.hold();
    caption(null);
    events.end();
  };
  const go = (n: number) => {
    while (scenes.get(n)?.skip) n++;
    wanted = n;
    if (n > end) return finish();
    const next = prepare(n);
    if (!next) return wait();
    let there = false;
    void next.then((r) => {
      there = true;
      if (wanted !== n || !playing) return;
      if (shutSince !== null) {
        shutSince = null;
        events.waiting(false);
      }
      reel = r;
      events.scene(n, r.scene.piece);
      roll(r, 0);
      for (const ahead of [n + 1, n + 2]) prepare(ahead);
    }).catch((e: unknown) => {
      // One broken scene must not end the evening.
      console.error('scene', n, e);
      if (wanted === n && playing) go(n + 1);
    });
    setTimeout(() => !there && wanted === n && wait(), 120);
  };
  const wait = () => {
    if (shutSince !== null || !playing) return;
    shutSince = desk.now();
    caption(null);
    desk.noise('curtain', desk.now());
    events.waiting(true);
  };
  const caption = (r: Reel | null, u = 0) => {
    const c = r && film ? captionAt(film, r, u) : null, key = c ? `${c.who}:${c.text}` : '';
    if (key === said) return;
    said = key;
    events.caption(c);
  };

  /** One picture. */
  const draw = () => {
    if (top) {
      top.draw(wall());
      if (wall() < toBed) return;
      top.dispose();
      top = null;
      toBed = Infinity;
      if (playing) go(wanted);
      return;
    }
    if (!film || !reel) return;
    const u = clock.u;
    const shut = shutSince === null ? 0 : clamp((desk.now() - shutSince) / SHUT);
    if (shut >= 1 && !voting) return interval(film, desk.now());
    project(film, reel, Math.max(0, u), shut);
    if (!playing || !clock.running || voting || shutSince !== null) return;
    caption(reel, u);
    if (u < reel.length) return;
    if (reel.scene.piece === 'guess' && reel.scene.choices?.length) {
      voting = true;
      events.guess(reel.scene.opts.ask ?? '', reel.scene.choices);
    } else {
      go(reel.scene.n + 1);
    }
  };
  const interval = (f: Production, t: number) => {
    f.veil();
    f.front.draw(t, 1, 1);
    world.aim({ p: [0, 2, 10], l: [0, 2, 0], f: 30 });
    world.shoot();
  };

  // ---------------------------------------------------------------- the loop

  let ratio = Math.min(2, globalThis.devicePixelRatio || 1);
  let slow = 0, last = 0, frame = 0;
  const loop = (now: number) => {
    if (!open) return;
    frame = requestAnimationFrame(loop);
    const took = now - last;
    last = now;
    // A phone that cannot keep up gets fewer pixels, not fewer pictures.
    if (took < 400) slow = slow * 0.95 + took * 0.05;
    if (slow > 27 && ratio > 1) {
      ratio = Math.max(1, ratio - 0.25);
      slow = 16;
      resize();
    }
    draw();
  };
  const resize = () => {
    const w = canvas.clientWidth || 960, h = canvas.clientHeight || 540;
    world.resize(w, h, ratio);
  };
  const awake = () => {
    if (!frame && open) frame = requestAnimationFrame(loop);
  };
  const hidden = () => {
    if (document.hidden) theatre.pause();
  };
  const tapped = (e: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    const thing = top?.hit((e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height);
    if (thing) events.tap(thing);
  };
  document.addEventListener('visibilitychange', hidden);
  canvas.addEventListener('pointerdown', tapped);
  resize();

  const theatre: Theatre = {
    async showTable(table) {
      // back from the film to the table
      playing = voting = false;
      toBed = Infinity;
      hush();
      caption(null);
      top?.dispose();
      film?.veil();
      top = new TableTop(world, table);
      world.warm();
      awake();
    },
    wake: (thing) => top?.wake(wall(), thing),
    lookAt: (point) => top?.lookAt(wall(), point),
    act: (thing, mood, seconds) => top?.act(wall(), thing, mood, seconds),
    where: (thing) => top?.where(thing) ?? null,

    async open({ kind, header, seed, gentle }) {
      const table = top?.view.table;
      if (!table) throw new Error('open: showTable has to come first');
      await loadFonts();
      film?.dispose();
      film = produce(world, table, { kind, header, seed, gentle, calm: o.calm });
      reel = null;
      voting = false;
      shutSince = null;
      reels.clear();
      scenes.clear();
      end = header.plan.length + 1;
      wanted = 0;
      film.veil();
    },
    add(scene) {
      if (scenes.has(scene.n)) return;
      scenes.set(scene.n, scene);
      if (scene.n <= wanted + 2) prepare(scene.n);
      if (playing && scene.n === wanted && (!reel || shutSince !== null)) go(scene.n);
    },
    last(n) {
      end = n;
      if (playing && shutSince !== null && wanted > end) finish();
    },
    play() {
      if (playing || !film) return;
      playing = true;
      awake();
      if (top) {
        prepare(wanted);
        toBed = top.sleep(wall());
        return;
      }
      if (!reel || shutSince !== null) return go(wanted);
      if (voting) return clock.run(clock.u);
      // In the middle of a sentence it begins again: half a sentence is hard to understand.
      const u = clock.u, line = reel.beats.find((b) => isLine(b.beat) && u > b.a && u < b.b);
      roll(reel, line ? Math.max(0, line.a - 0.05) : u);
    },
    pause() {
      if (!playing) return;
      playing = false;
      clock.hold();
      hush();
    },
    answer() {
      if (!voting || !reel) return;
      voting = false;
      playing = true;
      go(reel.scene.n + 1);
    },
    replay() {
      hush();
      voting = false;
      shutSince = null;
      reel = null;
      playing = true;
      go(0);
    },

    still(n, u) {
      const scene = scenes.get(n);
      if (film && scene && !scene.skip) project(film, stage(film, scene), u);
    },
    lengthOf(n) {
      const scene = scenes.get(n);
      return scene && !scene.skip ? timeBeats(scene, STAGINGS[scene.piece].gaps).length : 0;
    },
    resize,
    close() {
      open = false;
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', hidden);
      canvas.removeEventListener('pointerdown', tapped);
      hush();
      top?.dispose();
      film?.dispose();
      world.dispose();
    },
  };
  return theatre;
}
