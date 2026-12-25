import type { ReadyScene } from '@shared/types';
import { isLine } from '../../shared/script';
import type { SoundDesk, StageEvents, Theatre } from './api';
import { Chores, atOnce } from './chores';
import { Clock } from './clock';
import { type Production, producing } from './film';
import { loadFonts } from './fonts';
import { CARD_BEAT, type Freeze, introductions, passedOver } from './introductions';
import { clamp } from './math';
import { type Reel, type Voice, captionAt, project, rehearsing, stage, staging } from './reel';
import { Sharpness } from './sharpness';
import { cutsOf, scoreOf } from './short';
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
/** Milliseconds before each picture for what comes later: while something plays, shortly before it is needed, and behind the curtain. */
const SPARE = { playing: 4, soon: 9, shut: 24 };
/** Shorter than this only screens with 120 pictures a second ask for one; sixty are enough and leave the phone cool. */
const FASTEST = 10;
/** Real pixels that a phone and a computer can be expected to paint. */
const PIXELS = { phone: 2.6e6, computer: 5e6 };

/**
 * The theatre: shows the table, then plays the film. Scenes come one by one while the writer is still at work; they are
 * prepared in the background and played by number.
 */
export function createTheatre(canvas: HTMLCanvasElement, desk: SoundDesk, events: StageEvents, o: { calm: boolean }): Theatre {
  const world = new World(canvas, { shadows: Math.min(canvas.clientWidth, canvas.clientHeight) < 500 ? 1024 : 2048 });
  const clock = new Clock(() => desk.now());
  const scenes = new Map<number, ReadyScene>();
  const reels = new Map<number, Promise<Reel>>();
  const chores = new Chores();
  let top: TableTop | null = null;
  let film: Production | null = null;
  let reel: Reel | null = null;
  let end = Infinity;
  let wanted = 0; // number of the scene that plays or is waited for
  let playing = false;
  let toBed = Infinity; // when the table is asleep again and the film may begin
  let open = true;
  let voting = false;
  let filming = false; // the short version is being made, and nobody else may use the stage
  let shutSince: number | null = null; // the interval curtain closes, on the desk's clock
  let said = '';
  let stops: (() => void)[] = [];

  /** The table lives before anybody has touched the page, and until then the clock of the sound stands still. */
  const wall = () => performance.now() / 1000;

  // ---------------------------------------------------------------- preparing

  const loadVoices = async (scene: ReadyScene, cards: readonly Freeze[]) => {
    const late = new Promise<null>((done) => setTimeout(done, PATIENCE * 1000, null));
    const spoken = [
      ...scene.clips.map((clip) => ({ clip, index: clip.beat, beat: scene.beats[clip.beat] })),
      ...cards.flatMap(({ clip, card, line }) => (clip ? [{ clip, index: CARD_BEAT + card, beat: line }] : [])),
    ];
    const found = await Promise.all(spoken.map(async ({ clip: c, index, beat }): Promise<[number, Voice] | null> => {
      const mood = beat && isLine(beat) ? beat.mood : undefined;
      const voice = await Promise.race([desk.voice(c.url, { part: c.voice, mood, seconds: c.seconds }).catch(() => null), late]);
      return voice && [index, voice];
    }));
    return new Map(found.filter((v) => v !== null));
  };
  const unplayed = (n: number): boolean => {
    const scene = scenes.get(n);
    return !!scene && passedOver(scene, film?.gentle ?? false);
  };
  /** Null while something is missing: the scene itself, or one before it, because then nobody knows who has been introduced. */
  const prepare = (n: number): Promise<Reel> | null => {
    const scene = scenes.get(n), made = reels.get(n);
    if (made || !scene || !film || unplayed(n)) return made ?? null;
    const production = film, cards = film.gentle ? [] : introductions(n, scenes, film.header.cast, (piece) => STAGINGS[piece].gaps);
    if (!cards) return null;
    // A picture comes with the first scene that needs it, and that scene may be one that is passed over.
    const drawn = [...scenes].flatMap(([m, s]) => (m < n ? s.drawn : []));
    const next = loadVoices(scene, cards).then((voices) => chores.do(n, staging(production, scene, { voices, cards, drawn })));
    reels.set(n, next);
    // A scene that is waited for begins without a rehearsal.
    void next.then((r) => chores.do(n, rehearsing(production, r, () => wanted < n && painting()))).catch(() => {}); // whatever is wrong with it will show when it plays
    return next;
  };
  /** The next two scenes that will be played, as far as they have arrived. */
  const ahead = () => {
    for (let n = wanted + 1, two = 0; two < 2 && n <= wanted + 4; n++) if (!unplayed(n)) two++, prepare(n);
  };
  /** The scenes before this one are over. They are made again when somebody wants to see the film again. */
  const strike = (n: number) => {
    for (const [m, old] of reels) {
      if (m >= n || !film) continue;
      const production = film;
      reels.delete(m);
      void old.then((r) => production.strike(r.props), () => {});
    }
  };
  /** Whether a picture follows at once, so that nobody sees what was drawn before it. */
  const painting = () => top !== null || (film !== null && reel !== null);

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
    for (const again of [0, 1]) prepare(again); // for whoever wants to see it once more
  };
  const go = (n: number) => {
    while (unplayed(n)) n++;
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
      strike(n);
      ahead();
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
    if (u < reel.length || wanted > reel.scene.n) return; // over once is enough, even when the next one is late
    onward(reel.scene);
  };
  /** After the scene that asks for a guess comes the vote, also for whoever skips ahead. */
  const onward = ({ n, piece, choices, opts }: ReadyScene) => {
    if (piece !== 'guess' || !choices?.length) return go(n + 1);
    voting = true;
    events.guess(opts.ask ?? '', choices);
  };
  const interval = (f: Production, t: number) => {
    f.veil();
    f.front.draw(t, 1, 1);
    world.aim({ p: [0, 2, 10], l: [0, 2, 0], f: 30 });
    world.shoot();
  };

  // ---------------------------------------------------------------- the loop

  const size = () => ({ w: canvas.clientWidth || 960, h: canvas.clientHeight || 540 });
  const sharpness = new Sharpness(globalThis.devicePixelRatio || 1, size().w * size().h, matchMedia('(pointer: coarse)').matches ? PIXELS.phone : PIXELS.computer);
  let last = 0, frame = 0, busy = 0;
  const loop = (now: number) => {
    if (!open) return;
    frame = requestAnimationFrame(loop);
    const took = now - last;
    if (took < FASTEST) return;
    last = now;
    if (filming) return chores.work(SPARE.shut);
    // Pictures that had to wait for a chore say nothing about the phone.
    if (chores.idle && busy === 0 && sharpness.saw(took)) resize();
    // Every third picture is late anyway? Then the chores have to wait a little, but never for long.
    if (chores.idle) busy = 0;
    else if (took < 25 || spare() > SPARE.playing || busy++ % 3 === 0) chores.work(spare());
    draw();
  };
  const spare = (): number => {
    if (shutSince !== null || !reel) return SPARE.shut;
    return playing && reel.length - clock.u < 3 ? SPARE.soon : SPARE.playing;
  };
  let fitted = size();
  const resize = () => {
    fitted = size();
    world.resize(fitted.w, fitted.h, sharpness.ratio);
  };
  /** A canvas is empty after it got another size: the picture is painted again at once, or the stage is black for a moment. */
  const refit = () => {
    const { w, h } = size();
    if (!open || filming || (w === fitted.w && h === fitted.h)) return;
    resize();
    draw();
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
      atOnce(world.warming([world.scene]));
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
      chores.drop();
      film?.dispose();
      film = reel = null;
      voting = false;
      shutSince = null;
      reels.clear();
      scenes.clear();
      end = header.plan.length + 1;
      wanted = 0;
      film = await chores.do(-1, producing(world, table, { kind, header, seed, gentle, calm: o.calm }));
      void chores.do(-1, film.sending());
    },
    add(scene) {
      if (scenes.has(scene.n)) return;
      scenes.set(scene.n, scene);
      prepare(wanted);
      ahead();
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
    next() {
      // `wanted` is ahead of the scene when the next one is on its way already.
      if (!playing || top || !reel || voting || shutSince !== null || wanted > reel.scene.n) return;
      hush();
      caption(null);
      onward(reel.scene);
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
      if (!film || !scene || unplayed(n)) return;
      const once = stage(film, scene);
      project(film, once, u);
      film.strike(once.props);
    },
    async short({ w, h, ratio }, card) {
      const production = film, cuts = cutsOf([...scenes.values()], (piece) => STAGINGS[piece].gaps, production?.gentle ?? false);
      if (!production || !cuts || filming) return null;
      theatre.pause();
      filming = true;
      awake();
      world.resize(w, h, ratio);
      const made: Reel[] = [];
      const close = () => {
        if (!filming) return;
        for (const r of made) production.strike(r.props);
        filming = false;
        resize();
      };
      try {
        for (const { n } of cuts) {
          const scene = scenes.get(n)!, drawn = [...scenes].flatMap(([m, s]) => (m < n ? s.drawn : []));
          made.push(await chores.do(-1, staging(production, scene, { voices: await loadVoices(scene, []), drawn })));
          atOnce(world.warming(made.at(-1)!.props));
        }
      } catch (e) {
        close();
        throw e;
      }
      const seconds = cuts.reduce((sum, c) => sum + c.to - c.from, 0);
      return {
        seconds, close, asks: cuts[0]!.to - cuts[0]!.from,
        score: scoreOf(cuts, (cut) => (({ scene, beats, staging: { cues } }) => ({ scene, beats, cues }))(made[cuts.indexOf(cut)]!), card),
        draw(t) {
          let i = 0, u = Math.max(0, t);
          for (; i < cuts.length - 1 && u >= cuts[i]!.to - cuts[i]!.from; i++) u -= cuts[i]!.to - cuts[i]!.from;
          const { from, to } = cuts[i]!, at = Math.min(from + u, to);
          project(production, made[i]!, at);
          return captionAt(production, made[i]!, at, from - 0.05);
        },
      };
    },
    lengthOf(n) {
      const scene = scenes.get(n);
      return scene && !unplayed(n) ? timeBeats(scene, STAGINGS[scene.piece].gaps).length : 0;
    },
    resize: refit,
    close() {
      open = false;
      chores.drop();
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
