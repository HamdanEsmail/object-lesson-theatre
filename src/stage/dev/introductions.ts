import type { ReadyScene } from '@shared/types';
import { STAGINGS } from '../pieces';
import { canvas } from '../canvas';
import { produce } from '../film';
import { loadFonts } from '../fonts';
import { type Freeze, CARD_IN, delayed, introductions } from '../introductions';
import { project, stage } from '../reel';
import { World } from '../world';
import { findPlay } from './model-play';
import { contactSheet, loadTable } from './sheets';

interface Options { words?: string | undefined; aspect?: string | undefined; w?: string | undefined; columns?: string | undefined; table?: string | undefined; cast?: string | undefined; calm?: string | undefined; only?: string | undefined; at?: string | undefined }

/** Every introduction of a film, from the last picture before the stop to the first one after it: `cards bath`, `cards onion --only 3 --at 0.1,0.2`. */
export async function cardsSheet(o: Options): Promise<HTMLCanvasElement> {
  await loadFonts();
  const table = await loadTable(o.table), { kind, header, scenes } = await findPlay(o.words || 'bath', table, o);
  const aspect = Number(o.aspect ?? 1.78), w = Number(o.w ?? (aspect < 1 ? 240 : 420)), world = new World(canvas(8, 8), { keep: true, shadows: 1024 });
  world.resize(w, Math.round(w / aspect), 1);
  const film = produce(world, table, { kind, header, seed: 3, gentle: false, calm: o.calm === 'yes' });
  const all = new Map(scenes.map((s): [number, ReadyScene] => [s.n, s]));
  const wanted = o.at?.split(',').map(Number);
  const cells = scenes.filter((s) => !s.skip).flatMap((scene) => {
    const cards = introductions(scene.n, all, header.cast, (piece) => STAGINGS[piece].gaps) ?? [];
    if (!cards.length || (o.only && String(scene.n) !== o.only)) return [];
    const reel = stage(film, scene, { cards });
    const moments = (f: Freeze) => {
      const from = delayed(cards, f.at) - f.long;
      console.log(`${scene.n} ${scene.piece}: ${f.role} at ${f.at.toFixed(1)}, in the film ${from.toFixed(1)}, for ${f.long.toFixed(1)} s: ${f.line.text}`);
      return (wanted ?? [-0.05, 0.03, 0.12, 0.22, CARD_IN + 0.5, f.long - 0.06, f.long + 0.1]).map((q) => ({ name: `${scene.piece} ${f.role} ${q.toFixed(2)}`, t: from + q }));
    };
    return cards.flatMap(moments).map(({ name, t }) => ({
      name,
      draw() {
        project(film, reel, t);
        return world.canvas;
      },
    }));
  });
  return contactSheet(cells, Number(o.columns ?? wanted?.length ?? 7));
}
