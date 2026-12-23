import { createTheatre } from '../index';
import { canvas, inkOf } from '../canvas';
import { modelPlay } from './scenes';
import { loadTable } from './sheets';
import { silentDesk } from './silent';

/**
 * Plays a whole film through the same door as the app, faster than life: table, waking up, film, a scene that comes
 * late, a pause, the vote, the end. Everything that the app would hear about is logged.
 */
export async function rehearsal(name: string, rate: number): Promise<HTMLCanvasElement> {
  const stage = canvas(480, 270);
  Object.assign(stage.style, { width: '480px', height: '270px' });
  document.body.append(stage);
  const desk = silentDesk(undefined, rate), began = desk.now();
  const log = (what: string) => console.log(`${(desk.now() - began).toFixed(1).padStart(6)} ${what}`);
  const wait = (seconds: number) => new Promise((done) => setTimeout(done, (seconds / rate) * 1000));
  let over = () => {};
  const finished = new Promise<void>((done) => (over = done));
  const theatre = createTheatre(stage, desk, {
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
  const copy = canvas(stage.width, stage.height);
  theatre.still(3, 2);
  inkOf(copy).drawImage(stage, 0, 0);
  theatre.close();
  stage.remove();
  return copy;
}
