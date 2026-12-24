import { isLine } from '../../../shared/script';
import type { Header, ReadyScene } from '../../../shared/types';
import { type FilmKind, NARRATOR, type Voice } from '../../../shared/words';
import { createDesk } from '../../../src/sound';
import { canvas } from '../../../src/stage/canvas';
import { modelPlay } from '../../../src/stage/dev/scenes';
import { loadTable } from '../../../src/stage/dev/sheets';
import { produce } from '../../../src/stage/film';
import { loadFonts } from '../../../src/stage/fonts';
import { stage } from '../../../src/stage/reel';
import { World } from '../../../src/stage/world';

/** What tools/sound/mixdown.mjs calls: a whole film through the real desk, without its pictures, in real time. */
interface Play {
  kind: FilmKind;
  header: Header;
  scenes: ReadyScene[];
}
interface Clip {
  n: number;
  beat: number;
  seconds: number;
}
declare global {
  interface Window {
    lines(name: string): { n: number; beat: number; part: Voice; text: string }[];
    perform(o: { model?: string; show?: string; clips: string; dressed: boolean; tunes: boolean; only: string[] }): Promise<{ samples: string; rate: number; log: string[] }>;
  }
}

const partOf = (header: Header, who: string): Voice => (who === NARRATOR ? 'velvet' : header.cast.find((r) => r.id === who)?.voice ?? 'velvet');

window.lines = (name) => {
  const { header, scenes } = modelPlay(name);
  return scenes.flatMap((s) => s.beats.flatMap((b, beat) => (isLine(b) ? [{ n: s.n, beat, part: partOf(header, b.who), text: b.text }] : [])));
};

/** The film as it was written: a model play with test voices, or a show that the app has made. */
async function find(model: string | undefined, show: string | undefined, clips: string): Promise<Play> {
  if (!model) {
    const made = (await (await fetch(show!)).json()) as { view: { kind: FilmKind; header: Header }; scenes: ReadyScene[] };
    return { kind: made.view.kind, header: made.view.header, scenes: made.scenes.map((s) => ({ ...s, clips: s.clips.map((c) => ({ ...c, url: c.url.startsWith('/') ? c.url : clips + c.url })) })) };
  }
  const play = modelPlay(model), spoken = (await (await fetch(`${clips}clips.json`)).json()) as Clip[];
  const scenes = play.scenes.map((s) => ({ ...s, clips: spoken.filter((c) => c.n === s.n).map((c) => ({ beat: c.beat, seconds: c.seconds, url: `${clips}${c.n}-${c.beat}.mp3` })) }));
  return { ...play, scenes };
}

/** An AudioContext whose loudspeaker is a tape. */
const tape: Float32Array[] = [];
class Taped extends AudioContext {
  constructor(o?: AudioContextOptions) {
    super({ ...o, sampleRate: 48_000 });
    const end = this.createGain();
    Object.defineProperty(this, 'destination', { value: end });
    const code = 'registerProcessor("tape",class extends AudioWorkletProcessor{process([i]){const l=i[0]||new Float32Array(128),r=i[1]||l,b=new Float32Array(256);for(let j=0;j<128;j++){b[2*j]=l[j];b[2*j+1]=r[j]}this.port.postMessage(b,[b.buffer]);return true}})';
    void this.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))).then(() => {
      const node = new AudioWorkletNode(this, 'tape', { channelCount: 2, channelCountMode: 'explicit' });
      node.port.onmessage = (m: MessageEvent<Float32Array>) => tape.push(m.data);
      end.connect(node).connect(Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'destination')!.get!.call(this) as AudioNode);
    });
  }
}

window.perform = async ({ model, show, clips, dressed, tunes, only }) => {
  const { kind, header, scenes } = await find(model, show, clips);
  await loadFonts();
  const world = new World(canvas(8, 8), { shadows: 256 });
  world.resize(64, 36, 1);
  const film = produce(world, await loadTable(), { kind, header, seed: 3, gentle: false, calm: false });
  const all = scenes.filter((s) => !s.skip).map((scene) => ({ scene, reel: stage(film, scene) }));
  const reels = only.length ? all.filter(({ scene }) => only.includes(scene.piece)) : all;

  window.AudioContext = Taped;
  const desk = createDesk(), log: string[] = [], began = desk.now();
  await desk.unlock();
  desk.expect(kind);
  const wait = (until: number) => new Promise<void>((done) => {
    const look = () => (desk.now() >= until ? done() : void setTimeout(look, 8));
    look();
  });
  const speak = (scene: ReadyScene) => Promise.all(scene.clips.map(async (c) => {
    if (!(await fetch(c.url)).ok) throw new Error(`no voice at ${c.url}`);
    const line = scene.beats[c.beat]!, mood = isLine(line) ? line.mood : 'calm';
    return [c.beat, await desk.voice(c.url, dressed && isLine(line) ? { part: partOf(header, line.who), mood, seconds: c.seconds } : { seconds: c.seconds })] as const;
  }));
  const spokenAhead = new Map(reels.map(({ scene }) => [scene.n, speak(scene)]));
  await Promise.all([...spokenAhead.values(), wait(began + 3)]);
  tape.length = 0;
  for (const { scene, reel } of reels) {
    const voices = await spokenAhead.get(scene.n)!;
    // from here on as in Theatre.roll
    desk.hush();
    const zero = desk.now() + 0.06, spoken = new Map(voices);
    for (const { index, a } of reel.beats) spoken.get(index)?.play(zero + a);
    for (const c of reel.staging.cues) {
      if (c.tune !== undefined && tunes) desk.tune(c.tune, zero + c.t);
      if (c.noise) desk.noise(c.noise, zero + c.t, c.gain ?? 1);
    }
    log.push(`${((tape.length * 128) / 48_000).toFixed(2)} ${scene.n} ${scene.piece} ${reel.staging.cues.map((c) => `${c.tune ?? c.noise ?? 'silence'}@${c.t.toFixed(1)}`).join(' ')}`);
    await wait(zero + reel.length + (scene.piece === 'guess' ? 1.5 : 0));
  }
  desk.hush();
  await wait(desk.now() + 1.5);
  const sound = new Int16Array(tape.length * 256);
  tape.forEach((b, i) => b.forEach((v, j) => (sound[i * 256 + j] = Math.round(Math.max(-1, Math.min(1, v)) * 32767))));
  const url = await new Promise<string>((done) => {
    const reader = new FileReader();
    reader.onload = () => done(reader.result as string);
    reader.readAsDataURL(new Blob([sound]));
  });
  return { samples: url.slice(url.indexOf(',') + 1), rate: 48_000, log };
};
document.body.dataset.ready = 'yes';
