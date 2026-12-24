import type { ReadyScene, ShowView } from '@shared/types';
import { LONG, RATE, TRAILER_OF, cutAt } from '../../app/pages/cuts';
import { tableOf } from '../../app/table';
import { canvas } from '../canvas';
import { produce } from '../film';
import { loadFonts } from '../fonts';
import { type Reel, project, stage } from '../reel';
import { World } from '../world';

/** Films the piece of a recorded show that the front page plays, picture by picture. */
export async function trailer(w: number, h: number) {
  await loadFonts();
  const { view, scenes } = (await (await fetch(`/shows/${TRAILER_OF}/show.json`)).json()) as { view: ShowView; scenes: ReadyScene[] };
  const world = new World(canvas(8, 8), { keep: true, shadows: 1024 });
  world.resize(w, h, 2); // filmed twice as large, for smooth edges
  const film = produce(world, await tableOf(view.photo), { kind: view.kind, header: view.header!, seed: 3, gentle: false, calm: false });
  // in their order, because what was done to somebody is still seen in the next scene
  const reels = new Map<string, Reel>(scenes.map((s) => [s.piece, stage(film, s)]));
  return {
    pictures: Math.floor(LONG * RATE),
    picture(i: number): string {
      const { cut, at } = cutAt(i / RATE);
      project(film, reels.get(cut.scene)!, at);
      return world.canvas.toDataURL('image/jpeg', 0.92).split(',')[1]!;
    },
  };
}
