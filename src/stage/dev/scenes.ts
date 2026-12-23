import type { ReadyScene } from '@shared/types';
import { bathScript, bathSheet } from '../../../shared/examples/bath';
import { onionScript, onionSheet } from '../../../shared/examples/onion';
import { isMove, readScript } from '../../../shared/script';
import { canvas } from '../canvas';
import { type Production, produce } from '../film';
import { loadFonts } from '../fonts';
import { type Reel, project, stage } from '../reel';
import { World } from '../world';
import { contactSheet, loadTable } from './sheets';

/** The two plays written by hand, as they would arrive from the server, without voices. */
export function modelPlay(name: string) {
  const [text, sheet] = name === 'onion' ? [onionScript, onionSheet] as const : [bathScript, bathSheet] as const;
  const { header, scenes } = readScript(text).script;
  const facts = new Map(sheet.facts.map((f) => [f.id, f]));
  const ready = scenes.map((scene): ReadyScene => ({
    ...scene, clips: [], drawn: [],
    pins: scene.beats.flatMap((b) => {
      const f = isMove(b) && b.verb === 'pin' ? facts.get(b.args[0] ?? '') : undefined;
      return f ? [{ fact: f.id, quote: f.quote, site: sheet.sources[f.source]!.site }] : [];
    }),
  }));
  return { kind: name === 'onion' ? 'soap' as const : 'detective' as const, header, scenes: ready };
}

interface Options { words?: string | undefined; aspect?: string | undefined; w?: string | undefined; columns?: string | undefined; table?: string | undefined; calm?: string | undefined }

/**
 * Stills of a scene: `bath meet 1,2.5,4`. Without seconds six pictures spread over the scene; `bath all` shows every
 * scene in a row of its own.
 */
export async function sceneSheet(play: string, o: Options): Promise<HTMLCanvasElement> {
  const [which = 'all', times] = (o.words ?? '').split(' ');
  await loadFonts();
  const { kind, header, scenes } = modelPlay(play);
  const aspect = Number(o.aspect ?? 1.78), w = Number(o.w ?? (aspect < 1 ? 300 : 520));
  const world = new World(canvas(8, 8), { keep: true, shadows: 1024 });
  world.resize(w, Math.round(w / aspect), 1);
  const film: Production = produce(world, await loadTable(o.table), { kind, header, seed: 3, gentle: false, calm: o.calm === 'yes' });
  const chosen = which === 'all' ? scenes : scenes.filter((s) => s.piece === which || String(s.n) === which);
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
