import type { ReadyScene } from '@shared/types';
import type { Act, Effect, PieceId } from '@shared/words';
import { ACTS, EFFECTS } from '../../../shared/words';
import { isMove } from '../../../shared/script';
import type { TablePhoto } from '../api';
import { canvas, inkOf } from '../canvas';
import { type Production, produce } from '../film';
import { loadFonts } from '../fonts';
import { type Reel, project, stage } from '../reel';
import { TableTop } from '../tabletop';
import { World } from '../world';
import { type PlayOptions, findPlay, modelPlay as written } from './model-play';
import { contactSheet, loadTable } from './sheets';

/** Where all sheets take their play from. Tools outside of the clone put real shows in its place. */
export function modelPlay(name: string, table?: TablePhoto, cast?: string) {
  return written(name, table, cast);
}

interface Options { words?: string | undefined; aspect?: string | undefined; w?: string | undefined; columns?: string | undefined; table?: string | undefined; cast?: string | undefined; calm?: string | undefined; as?: string | undefined; gentle?: string | undefined; big?: string | undefined }

/**
 * Stills of a scene. A play without a vote is a gentle one: `bath meet 1,2.5,4`. Without seconds six pictures spread over the scene; `bath all` shows every
 * scene in a row of its own.
 */
export async function sceneSheet(play: string, o: Options & PlayOptions): Promise<HTMLCanvasElement> {
  const [which = 'all', times] = (o.words ?? '').split(' ');
  await loadFonts();
  const table = await loadTable(o.table), { kind, header, scenes } = await findPlay(play, table, o);
  const aspect = Number(o.aspect ?? 1.78), w = Number(o.w ?? (aspect < 1 ? 300 : 520));
  const world = new World(canvas(8, 8), { keep: true, shadows: 1024 });
  world.resize(w, Math.round(w / aspect), 1);
  const film: Production = produce(world, table, { kind, header, seed: 3, gentle: o.gentle ? o.gentle === 'yes' : !scenes.some((s) => s.piece === 'guess'), calm: o.calm === 'yes' });
  const chosen = (which === 'all' ? scenes : scenes.filter((s) => s.piece === which || String(s.n) === which)).map((s): ReadyScene => {
    if (!o.as) return s;
    // the same words, played as another piece
    const [a = '', b = ''] = [...new Set(s.beats.flatMap((x) => (isMove(x) || x.who === 'narrator' ? [] : [x.who])))];
    return { ...s, piece: o.as as PieceId, opts: { who: a, a, b, ...s.opts } };
  });
  // What was done to somebody in the scenes before is still seen in this one.
  for (const s of scenes) if (s.n < (chosen[0]?.n ?? 0)) stage(film, s);
  const each = Number(o.columns ?? (aspect < 1 ? 8 : which === 'all' ? 5 : 4));
  const cells = chosen.flatMap((scene) => {
    let reel: Reel | null = null;
    const made = () => (reel ??= stage(film, scene));
    const { length, beats } = made();
    console.log(`${scene.n} ${scene.piece} ${length.toFixed(1)} s: ${beats.map((b) => `${isMove(b.beat) ? b.beat.verb : b.beat.who}@${b.a.toFixed(1)}-${b.b.toFixed(1)}`).join(' ')}`);
    const many = which === 'all' ? each : each * 2;
    const at = times ? times.split(',').map(Number) : Array.from({ length: many }, (_, i) => ((i + 0.6) / many) * length);
    return at.map((u) => ({
      name: `${scene.piece} ${u.toFixed(2)}`,
      draw() {
        project(film, made(), u);
        return world.canvas;
      },
    }));
  });
  return contactSheet(cells, times ? Math.min(each, cells.length) : each);
}

/** The table of the front page: asleep, waking up, looking at a finger, grumbling. */
export async function tableSheet(o: Options): Promise<HTMLCanvasElement> {
  const aspect = Number(o.aspect ?? 1.78), w = Number(o.w ?? 640);
  const world = new World(canvas(8, 8), { keep: true, shadows: 1024 });
  world.resize(w, Math.round(w / aspect), 1);
  const table = await loadTable(o.table), top = new TableTop(world, table);
  top.wake(1);
  top.lookAt(5, [0.05, 0.1]);
  top.lookAt(6, 'you');
  table.things.slice(0, 4).forEach((t, i) => top.act(7, t.id, (['angry', 'crying', 'sly', 'shocked'] as const)[i]!, 3));
  top.sleep(10);
  return contactSheet([0, 1.3, 2, 4, 5.6, 8, 10.4, 10.7, 11.1].map((t) => ({
    name: `${t} s`,
    draw() {
      top.draw(t);
      const c = canvas(w, Math.round(w / aspect)), g = inkOf(c);
      g.drawImage(world.canvas, 0, 0);
      g.fillStyle = '#ffffff';
      if (t === 8) for (const { id } of table.things) {
        const [x, y] = top.where(id)!;
        g.fillText(`${id} ${top.hit(x, y)}`, x * w, y * c.height);
      }
      return c;
    },
  })), 3);
}

/** Every effect on an actor and on a paper, a second after it began and when it is done: `effects`, `effects melt,glow`. */
export async function effectSheet(o: Options): Promise<HTMLCanvasElement> {
  await loadFonts();
  const { kind, header } = modelPlay(o.table === 'onion' ? 'onion' : 'bath'), aspect = Number(o.aspect ?? 1), w = Number(o.w ?? 230);
  const world = new World(canvas(8, 8), { keep: true, shadows: 1024 });
  world.resize(w, Math.round(w / aspect), 1);
  const film = produce(world, await loadTable(), { kind, header, seed: 3, gentle: false, calm: false });
  const names = (o.words ? o.words.split(',') : Object.keys(EFFECTS)) as Effect[], big = o.big === 'yes';
  const cells = names.flatMap((effect) => [header.cast[1]!.id, 'duck'].flatMap((id) => {
    const scene: ReadyScene = { n: 5, piece: 'meet', opts: {}, clips: [], drawn: [], pins: [], beats: [{ k: 'move', verb: 'fx', args: [id, effect], big }, { k: 'move', verb: 'wait', args: [], big: false }] };
    const reel = stage(film, scene), from = reel.beats[0]!.a;
    return (big ? [1.1, 1.45, 2.1] : [0.8, 1.6]).map((q) => ({
      name: `${effect} ${q}`,
      draw() {
        project(film, reel, from + q);
        return world.canvas;
      },
    }));
  }));
  return contactSheet(cells, Number(o.columns ?? 8));
}

/** One effect after the other on one thing of any table: `then t9 out,lit --table b9`, `then t2 open-cream,open-brown`. A paper goes by its name. */
export async function thenSheet(o: Options): Promise<HTMLCanvasElement> {
  await loadFonts();
  const [id = 't1', list = 'open-cream,open-brown'] = (o.words ?? '').split(' '), effects = list.split(',').map((e) => e.split('-'));
  const table = await loadTable(o.table), { kind, header } = modelPlay('bath', table, `${id},${table.things.filter((t) => t.id !== id).map((t) => t.id).join()}`);
  const aspect = Number(o.aspect ?? 1), w = Number(o.w ?? 300), world = new World(canvas(8, 8), { keep: true, shadows: 1024 });
  world.resize(w, Math.round(w / aspect), 1);
  const film = produce(world, table, { kind, header, seed: 3, gentle: false, calm: false }), who = header.cast.find((r) => r.body === id)?.id ?? id;
  const wait: ReadyScene['beats'][number] = { k: 'move', verb: 'wait', args: [], big: false };
  const scene: ReadyScene = { n: 5, piece: 'meet', opts: {}, clips: [], drawn: [], pins: [], beats: [wait, ...effects.flatMap((words) => [{ k: 'move' as const, verb: 'fx' as const, args: [who, ...words], big: o.big === 'yes' }, wait, wait])] };
  const reel = stage(film, scene), moves = reel.beats.filter(({ beat }) => isMove(beat) && beat.verb === 'fx');
  const cells = [{ name: 'before', u: 0.7 }, ...moves.flatMap(({ a, b }, i) => [0.3, 0.6, 1, 1.7].map((q) => ({ name: `${effects[i]!.join(' ')} ${q}`, u: a + (b - a) * q })))].map(({ name, u }) => ({
    name,
    draw() {
      project(film, reel, u);
      return world.canvas;
    },
  }));
  return contactSheet(cells, Number(o.columns ?? cells.length));
}

/** Every move of the script, early, in the middle and at its end: `acts`, `acts slap,arrest,light-grey`. */
export async function actSheet(o: Options): Promise<HTMLCanvasElement> {
  await loadFonts();
  const { kind, header } = modelPlay(o.table ?? 'onion'), aspect = Number(o.aspect ?? 1.5), w = Number(o.w ?? 260);
  const world = new World(canvas(8, 8), { keep: true, shadows: 1024 });
  world.resize(w, Math.round(w / aspect), 1);
  const film = produce(world, await loadTable(), { kind, header, seed: 3, gentle: false, calm: false });
  const [a, b] = header.cast.map((r) => r.id) as [string, string], two = ['go', 'hug', 'push', 'slap', 'link', 'strings'], alone = ['thunder', 'smoke', 'petals', 'wait'];
  const argsOf = (verb: string) => (verb === 'give' ? [a, 'duck', b] : verb === 'show' || verb === 'hide' ? ['duck'] : verb === 'light' ? ['green'] : two.includes(verb) ? [a, b] : alone.includes(verb) ? [] : [a]);
  const names = o.words ? o.words.split(',') : Object.keys(ACTS).filter((v) => !['fx', 'pin', 'wait'].includes(v));
  const cells = names.flatMap((name) => {
    const [verb = '', ...more] = name.split('-');
    const scene: ReadyScene = { n: 5, piece: 'truth', opts: {}, clips: [], drawn: [], pins: [], beats: [{ k: 'move', verb: verb as Act, args: verb === 'light' && more.length ? more : [...argsOf(verb), ...more], big: false, ...(verb === 'sign' ? { text: 'IT WAS ME' } : {}) }] };
    const reel = stage(film, scene), { a: from, b: to } = reel.beats[0]!;
    return [0.3, 0.55, 1].map((q) => ({
      name: `${name} ${q}`,
      draw() {
        project(film, reel, from + (to - from) * q);
        return world.canvas;
      },
    }));
  });
  return contactSheet(cells, Number(o.columns ?? 6));
}
