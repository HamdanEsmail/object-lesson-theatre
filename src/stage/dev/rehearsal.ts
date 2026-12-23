import { createTheatre } from '../index';
import { canvas, inkOf } from '../canvas';
import { produce } from '../film';
import { loadFonts } from '../fonts';
import { type Reel, project, stage } from '../reel';
import { World } from '../world';
import { type PlayOptions, findPlay } from './model-play';
import { modelPlay } from './scenes';
import { loadTable } from './sheets';
import { silentDesk } from './silent';

/**
 * Plays a whole film through the same door as the app, faster than life: table, waking up, film, a scene that comes
 * late, a pause, the vote, the end. Everything that the app would hear about is logged.
 */
export async function rehearsal(name: string, rate: number): Promise<HTMLCanvasElement> {
  const screen = canvas(480, 270);
  Object.assign(screen.style, { width: '480px', height: '270px' });
  document.body.append(screen);
  const desk = silentDesk(undefined, rate), began = desk.now();
  const log = (what: string) => console.log(`${(desk.now() - began).toFixed(1).padStart(6)} ${what}`);
  const wait = (seconds: number) => new Promise((done) => setTimeout(done, (seconds / rate) * 1000));
  let over = () => {};
  const finished = new Promise<void>((done) => (over = done));
  const theatre = createTheatre(screen, desk, {
    caption: (c) => c && log(`   ${c.name || 'narrator'}: ${c.text}`),
    guess(ask, choices) {
      log(`GUESS ${ask} ${choices.map((c) => c.text).join(' | ')}`);
      void wait(2).then(() => theatre.answer(1));
    },
    scene: (n, piece) => log(`SCENE ${n} ${piece}`),
    waiting: (on) => log(`waiting ${on}`),
    end: () => (log('END'), over()),
    tap: (thing) => log(`tap ${thing}`),
  }, { calm: false });
  await theatre.showTable(await loadTable());
  theatre.wake();
  await wait(3);
  theatre.act('t1', 'grumpy', 2);
  theatre.lookAt([0.1, 0.1]);
  await wait(1);
  log(`the teapot is at ${theatre.where('t1')?.map((v) => v.toFixed(2)).join(', ')}`);
  const { kind, header, scenes } = modelPlay(name);
  await theatre.open({ kind, header, seed: 3, gentle: false });
  const late = 4;
  for (const s of scenes) if (s.n !== late) theatre.add(s);
  theatre.play();
  await wait(6);
  theatre.pause();
  log('pause');
  await wait(2);
  theatre.play();
  log('play');
  // the writer needs a little longer for one scene than the scenes before it last
  const before = scenes.filter((s) => s.n < late).reduce((sum, s) => sum + theatre.lengthOf(s.n), 0);
  await wait(before + 12);
  log(`scene ${late} arrives`);
  theatre.add(scenes.find((s) => s.n === late)!);
  await finished;
  const copy = canvas(screen.width, screen.height);
  theatre.still(3, 2);
  inkOf(copy).drawImage(screen, 0, 0);
  theatre.close();
  screen.remove();
  return copy;
}

/** Every picture must follow from the scene and the second alone: draws in another order and compares. */
export async function steady(o: PlayOptions): Promise<HTMLCanvasElement> {
  await loadFonts();
  const table = await loadTable(o.table), { kind, header, scenes } = await findPlay(o.words || 'bath', table, o);
  const world = new World(canvas(8, 8), { keep: true, shadows: 1024 });
  world.resize(320, 180, 1);
  const film = produce(world, table, { kind, header, seed: 3, gentle: false, calm: false });
  const copy = canvas(320, 180), g = copy.getContext('2d', { willReadFrequently: true })!;
  const shot = (reel: Reel, u: number) => {
    project(film, reel, u);
    g.clearRect(0, 0, 320, 180);
    g.drawImage(world.canvas, 0, 0);
    return g.getImageData(0, 0, 320, 180).data;
  };
  const reels = scenes.map((s) => {
    const began = performance.now(), reel = stage(film, s), took = performance.now() - began;
    if (took > 120) console.log(`${s.piece} takes ${took.toFixed(0)} ms to prepare`);
    return reel;
  }), first = new Map<string, Uint8ClampedArray>();
  const cost = { calls: 0, triangles: 0, at: '' };
  const moments = reels.flatMap((reel) => [0.2, 0.5, 0.8].map((k) => ({ reel, u: reel.length * k, key: `${reel.scene.piece} at ${k}` })));
  for (const m of moments) {
    first.set(m.key, shot(m.reel, m.u));
    const { calls, triangles } = world.renderer.info.render;
    if (calls > cost.calls) Object.assign(cost, { calls, triangles, at: m.key });
    if (calls > 60) console.log(`${m.key}: ${calls} calls, ${triangles} triangles`);
  }
  const holes = [...first.values()].filter((d) => d.some((v, i) => i % 4 === 3 && v < 255)).length;
  if (holes) console.log(`${holes} pictures are not opaque: the page shines through`);
  let wrong = 0;
  for (const m of moments.toReversed()) {
    const again = shot(m.reel, m.u), before = first.get(m.key)!;
    const off = again.reduce((n, v, i) => n + (Math.abs(v - before[i]!) > 6 ? 1 : 0), 0);
    if (off > 40) {
      wrong++;
      console.log(`${m.key}: ${off} values differ`);
    }
  }
  // How long the thinking takes, without the drawing.
  const began = performance.now();
  for (let i = 0; i < 300; i++) reels[3]!.staging.draw((i / 300) * reels[3]!.length);
  console.log(`${((performance.now() - began) / 300).toFixed(2)} ms of script for a picture of ${reels[3]!.scene.piece}`);
  const { textures, geometries } = world.renderer.info.memory;
  console.log(`${wrong} of ${moments.length} differ; dearest picture: ${cost.at}, ${cost.calls} calls, ${cost.triangles} triangles; ${textures} textures, ${geometries} geometries`);
  return copy;
}
