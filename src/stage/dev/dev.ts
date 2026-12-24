import { auditSheet } from './audit';
import { costSheet } from './cost';
import { cardsSheet } from './introductions';
import { actSheet, effectSheet, sceneSheet, tableSheet, thenSheet } from './scenes';
import { rehearsal, steady } from './rehearsal';
import { artSheet, spriteSheet } from './papers';
import { programSheet } from './programs';
import { rigSheet } from './rigs';
import { trailer } from './filming';
import { castSheet, faceSheet, gestureSheet, moodSheet, wearSheet } from './sheets';

/** What tools/stills.mjs calls. Every sheet is a canvas; the tool saves it as a picture. */
type Options = Record<string, string | undefined>;
const sheets: Record<string, (o: Options) => HTMLCanvasElement | Promise<HTMLCanvasElement>> = {
  bath: (o) => sceneSheet('bath', o),
  onion: (o) => sceneSheet('onion', o),
  real: (o) => sceneSheet('real', o),
  cards: (o) => cardsSheet(o),
  rehearse: (o) => rehearsal(o.words || 'bath', Number(o.rate ?? 8)),
  steady: (o) => steady(o),
  cost: (o) => costSheet(o),
  programs: () => programSheet(),
  acts: (o) => actSheet(o),
  effects: (o) => effectSheet(o),
  then: (o) => thenSheet(o),
  table: (o) => tableSheet(o),
  faces: () => faceSheet(),
  cast: (o) => castSheet(o.table),
  moods: (o) => moodSheet(o.words || undefined),
  gestures: (o) => gestureSheet(o.words || undefined, o.table),
  rig: (o) => rigSheet(o),
  audit: (o) => auditSheet(o),
  arts: (o) => artSheet(o.words || undefined, Number(o.w ?? 150)),
  sprites: (o) => spriteSheet(o.words || undefined),
  wears: (o) => wearSheet(o.words || undefined, o.table, o.cast),
};

declare global {
  interface Window { stills: (name: string, o: Options) => Promise<string>; trailer: typeof trailer }
}
window.stills = async (name, o) => {
  const make = sheets[name];
  if (!make) throw new Error(`There is no sheet called ${name}. Known: ${Object.keys(sheets).join(', ')}`);
  return (await make(o)).toDataURL('image/jpeg', 0.88);
};
window.trailer = trailer;
document.body.dataset.ready = 'yes';
