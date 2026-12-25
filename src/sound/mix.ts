import type { Score } from '../stage/api';
import { DeskClock } from './clock';
import { Duck } from './duck';
import { wire } from './graph';
import type { Library } from './load';
import { Music } from './music';
import { Noises } from './noises';
import { Voices } from './voices';

const RATE = 48_000;

/**
 * The same voices, noises, music and wires as on the stage, but for a file: everything is planned from second 0 of a clock
 * that stands still, and the browser reckons it as fast as it can.
 */
export async function mixed(score: Score, files: Library): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, Math.ceil(score.seconds * RATE), RATE), graph = wire(ctx, 1);
  const clock = new DeskClock(() => 0);
  clock.follow({ currentTime: 0, state: 'running' });
  const live = () => graph, duck = new Duck(clock, () => graph.fader);
  const music = new Music(clock, live, files), noises = new Noises(clock, live, files), voices = new Voices(clock, live, duck, () => {});
  // First everything has to be there, because nothing may come late. What does not come stays silent.
  const needed = [...new Set(['noises', ...score.tunes.flatMap(({ name }) => name ?? [])])];
  const [spoken] = await Promise.all([
    Promise.all(score.voices.map(async ({ url, line, at }) => ({ at, voice: await voices.load(url, line) }))),
    ...needed.map((name) => files.get(name).catch(() => null)),
  ]);
  for (const { at, voice } of spoken) voice.play(at);
  for (const { name, at, gain } of score.noises) noises.play(name, at, gain);
  for (const { name, at } of score.tunes) music.tune(name, at);
  await Promise.resolve(); // the music hears about the voices a moment later
  return ctx.startRendering();
}
