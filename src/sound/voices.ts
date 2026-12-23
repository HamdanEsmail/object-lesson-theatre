import type { Mood, Voice } from '@shared/words';
import type { DeskClock } from './clock';
import { COSTUMES, dress } from './costume';
import type { Duck } from './duck';
import type { Graph } from './graph';
import { decode, fetched } from './load';
import { babble, lufs, mouth } from './loudness';

/** What the stage may tell about a line. Everything is optional; the more it tells, the better it sounds. */
export interface LineOf {
  /** The part, for its costume. */
  part?: Voice;
  mood?: Mood;
  /** How long the backend says the clip is: the length of the silence when it does not come. */
  seconds?: number;
}
export interface Spoken {
  readonly seconds: number;
  readonly loudness: Float32Array;
  play(at: number): () => void;
}

/** The film does not wait longer than this for a voice. */
export const PATIENCE = 6;
const SPEECH = -16; // LUFS
const RATE = 24_000;
/** Length of a silence when nobody told us how long the line is. */
const UNKNOWN = 2.5;

interface Take {
  file: AudioBuffer;
  level: number;
  loudness: Float32Array;
}

export class Voices {
  private readonly sounding = new Set<() => void>();
  constructor(private readonly clock: DeskClock, private readonly graph: () => Graph | null, private readonly duck: Duck, private readonly begins: () => void) {}

  /** Never fails. A voice that is late is silent at first and can still be heard when its line comes later. */
  async load(url: string, line: LineOf = {}): Promise<Spoken> {
    let take: Take | null = null;
    const silent = babble(line.seconds ?? UNKNOWN);
    const coming = this.take(url, line).then((t) => void (take = t), () => {});
    await Promise.race([coming, new Promise((go) => setTimeout(go, PATIENCE * 1000))]);
    const spoken = {
      get seconds() {
        return take?.file.duration ?? line.seconds ?? UNKNOWN;
      },
      get loudness() {
        return take?.loudness ?? silent;
      },
      play: (at: number) => (take ? this.play(take, at) : () => {}),
    };
    return spoken;
  }

  hush(): void {
    for (const stop of [...this.sounding]) stop();
  }

  private async take(url: string, line: LineOf): Promise<Take> {
    const file = await decode(await fetched(url), RATE);
    const plain = file.getChannelData(0);
    if (line.part) file.copyToChannel(dress(plain, file.sampleRate, COSTUMES[line.part], line.mood), 0);
    const x = file.getChannelData(0);
    let top = 0;
    for (const v of x) top = Math.max(top, Math.abs(v));
    // Every voice of the library has its own loudness. Peaks may go three decibels into the ceiling, not more.
    const level = Math.min(10 ** ((SPEECH - lufs(x, file.sampleRate)) / 20), 1.25 / (top || 1), 8);
    return { file, level, loudness: mouth(x, file.sampleRate) };
  }

  private play({ file, level }: Take, at: number): () => void {
    const g = this.graph(), missed = this.clock.missed(at);
    if (!g || missed >= file.duration) return () => {};
    const gain = g.ctx.createGain(), source = g.ctx.createBufferSource();
    gain.gain.value = level;
    gain.connect(g.voices);
    source.buffer = file;
    source.connect(gain);
    source.start(this.clock.toAudio(at), missed);
    this.begins();
    const quiet = this.duck.add({ a: at, b: at + file.duration });
    const stop = () => {
      if (!this.sounding.delete(stop)) return;
      quiet();
      const now = this.clock.toAudio(this.clock.now());
      gain.gain.setTargetAtTime(0, now, 0.012);
      source.stop(now + 0.08);
    };
    this.sounding.add(stop);
    source.onended = () => {
      this.sounding.delete(stop);
      source.disconnect();
      gain.disconnect();
    };
    return stop;
  }
}
