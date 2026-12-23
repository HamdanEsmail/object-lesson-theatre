import { bathScript } from '../../../shared/examples/bath';
import { onionScript } from '../../../shared/examples/onion';
import { isMove, readScript } from '../../../shared/script';
import { canvas } from '../canvas';
import { produce } from '../film';
import { loadFonts } from '../fonts';
import { type Reel, project, stage } from '../reel';
import { World } from '../world';
import { contactSheet, loadTable } from './sheets';
import { STORIES } from './stories';

/** One paper model with a little story, inside of the real film: `rig flow`, `rig spoon --aspect 0.75`, `rig body 3,4.5`. */
export async function rigSheet(o: Record<string, string | undefined>): Promise<HTMLCanvasElement> {
  const [name = 'hand', times] = (o.words ?? '').split(' '), story = STORIES[name];
  if (!story) throw new Error(`no story ${name}; known: ${Object.keys(STORIES).join(', ')}`);
  await loadFonts();
  const soap = (o.kind ?? story.kind) === 'soap', play = soap ? onionScript : bathScript;
  const text = play.replace(/SCENE: inside[\s\S]*?\n\n/, `${story.scene.trim()}\n\n`).replace(/\nSCENE: wake/, `${(story.papers ?? '').trim()}\n\nSCENE: wake`);
  const { header, scenes } = readScript(text).script, scene = scenes.find((s) => s.piece === 'inside')!;
  const aspect = Number(o.aspect ?? 1.78), w = Number(o.w ?? (aspect < 1 ? 330 : 520)), world = new World(canvas(8, 8), { keep: true, shadows: 2048 });
  world.resize(w, Math.round(w / aspect), 1);
  const film = produce(world, await loadTable(), { kind: soap ? 'soap' : 'detective', header, seed: 3, gentle: false, calm: false });
  const reel: Reel = stage(film, { ...scene, clips: [], drawn: [], pins: [] }), { beats, length } = reel;
  console.log(`${length.toFixed(1)} s: ${beats.map((b) => `${isMove(b.beat) ? `*${b.beat.verb} ${b.beat.args.join(' ')}` : b.beat.who}@${b.a.toFixed(1)}-${b.b.toFixed(1)}`).join(' ')}`);
  // begin, middle and end of every move, or evenly spread
  const many = Number(o.many ?? (aspect < 1 ? 12 : 16)), moves = beats.filter((b) => isMove(b.beat));
  const at = times ? times.split(',').map(Number) : o.even ? Array.from({ length: many }, (_, i) => ((i + 0.6) / many) * length) : [0.8, 1.4, ...moves.flatMap((m) => [m.a + (m.b - m.a) * 0.3, m.a + (m.b - m.a) * 0.62, m.b + 0.15]), length - 0.3];
  const cells = at.map((u) => ({
    name: `${u.toFixed(1)} ${moves.filter((m) => u >= m.a - 0.05).map((m) => (isMove(m.beat) ? `${m.beat.big ? '!' : ''}${m.beat.verb} ${m.beat.args.join(' ')}` : '')).at(-1) ?? ''}`,
    draw() {
      project(film, reel, u);
      return world.canvas;
    },
  }));
  const sheet = contactSheet(cells, Number(o.columns ?? (aspect < 1 ? 6 : 4)));
  const { calls, triangles } = world.renderer.info.render;
  const began = performance.now();
  for (let i = 0; i < 200; i++) reel.staging.draw((i / 200) * length);
  console.log(`${calls} calls, ${triangles} triangles, ${((performance.now() - began) / 200).toFixed(2)} ms of script a picture`);
  return sheet;
}
