import { canvas, inkOf } from '../canvas';
import { produce } from '../film';
import { loadFonts } from '../fonts';
import { project, stage } from '../reel';
import { World } from '../world';
import { modelPlay } from './scenes';
import { loadTable } from './sheets';

const round = (v: number, digits = 1) => Number(v.toFixed(digits));

/**
 * What a play costs, scene by scene, as far as it can be said without a phone: milliseconds to prepare, script for a
 * picture (thinking and drawing commands), draw calls, triangles, pictures sent to the graphics card, garbage.
 * With `--slow 4` the processor is slowed down four times, about like a middle-class phone.
 */
export async function costSheet(o: Record<string, string | undefined>): Promise<HTMLCanvasElement> {
  await loadFonts();
  const { kind, header, scenes } = modelPlay(o.words || 'bath'), upright = o.aspect === 'tall';
  // Small, because here the processor also paints, and only its other work is meant.
  const world = new World(canvas(8, 8), { shadows: 128 }), gl = world.renderer.getContext() as WebGL2RenderingContext;
  // Every picture that goes to the graphics card is counted at the door.
  let sent = 0;
  for (const name of ['texImage2D', 'texSubImage2D'] as const) {
    const own = (gl[name] as (...a: unknown[]) => void).bind(gl);
    (gl as unknown as Record<string, unknown>)[name] = (...a: unknown[]) => {
      if (a.at(-1) instanceof HTMLCanvasElement) sent++;
      own(...a);
    };
  }
  world.resize(upright ? 39 : 64, upright ? 84 : 36, 1);
  const table = await loadTable(o.table);
  const now = () => performance.now(), heap = () => (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0;
  let t = now();
  const film = produce(world, table, { kind, header, seed: 3, gentle: false, calm: false });
  world.warm();
  console.log(`the film itself: ${round(now() - t, 0)} ms`);
  const all: Record<string, number>[] = [];
  const wanted = o.scenes?.split(',');
  for (const scene of scenes) {
    if (wanted && !wanted.includes(scene.piece)) continue;
    t = now();
    const reel = stage(film, scene);
    const make = now() - t;
    t = now();
    film.veil();
    world.warm();
    const warm = now() - t;
    let first = 0;
    for (const k of [0.05, 0.3, 0.6, 0.9]) {
      t = now();
      project(film, reel, reel.length * k);
      first = Math.max(first, now() - t);
    }
    gl.finish();
    // thirty pictures a second, for as long as the scene lasts, but at most twelve seconds
    const seconds = Math.min(12, reel.length), n = Math.round(seconds * 30);
    sent = 0;
    let think = 0, calls = 0, triangles = 0, calls0 = 0, slowest = 0, garbage = 0, before = heap();
    const began = now();
    for (let i = 0; i < n; i++) {
      const u = (i / 30) * (reel.length / seconds), a = now();
      film.veil();
      const cam = reel.staging.draw(u);
      think += now() - a;
      world.aim(cam);
      world.shoot();
      slowest = Math.max(slowest, now() - a);
      const { render } = world.renderer.info;
      calls0 += render.calls;
      calls = Math.max(calls, render.calls);
      triangles = Math.max(triangles, render.triangles);
      const after = heap();
      if (after > before) garbage += after - before;
      before = after;
      if (i % 30 === 29) gl.finish();
    }
    const each = (now() - began) / n, { memory, programs } = world.renderer.info;
    all.push({
      make: round(make, 0), warm: round(warm, 0), first: round(first, 0), think: round(think / n, 2), picture: round(each, 1), slowest: round(slowest, 0), calls: Math.round(calls0 / n), most: calls, triangles,
      'sent/s': round(sent / seconds), 'KB/pic': round(garbage / n / 1024, 0), textures: memory.textures, geometries: memory.geometries, programs: programs?.length ?? 0,
    });
    console.log(`${scene.piece.padEnd(9)} ${Object.entries(all.at(-1)!).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  }
  const mean = (k: string) => round(all.reduce((s, a) => s + a[k]!, 0) / all.length, 2), most = (k: string) => Math.max(...all.map((a) => a[k]!));
  console.log(`mean: think ${mean('think')} ms, picture ${mean('picture')} ms, calls ${mean('calls')}, sent/s ${mean('sent/s')}, ${mean('KB/pic')} KB garbage a picture; most: calls ${most('most')}, triangles ${most('triangles')}, make ${most('make')} ms, warm ${most('warm')} ms, first ${most('first')} ms, textures ${most('textures')}`);
  world.resize(320, 180, 1);
  const copy = canvas(world.canvas.width, world.canvas.height);
  project(film, stage(film, scenes[3]!), 2);
  inkOf(copy).drawImage(world.canvas, 0, 0);
  return copy;
}
