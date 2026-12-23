import type { FilmKind } from '@shared/words';
import { BEFORE, ROUND } from './catalogue';
import type { DeskClock } from './clock';
import type { Graph } from './graph';
import type { Library } from './load';
import type { Tune } from './names';

interface Layer {
  name: Tune;
  /** Desk time of its first bar, and where in the round it began. */
  from: number;
  skipped: number;
  gain: GainNode | null;
  source: AudioBufferSourceNode | null;
  /** It ends then, because another one takes over or silence was wished. */
  until: number;
  /** The scene is over. It fades unless the next scene asks for it again at once. */
  hushed: boolean;
  bin: ReturnType<typeof setTimeout> | null;
}

/** What a film will need, in this order. */
const SETS: Record<FilmKind | 'gentle', Tune[]> = {
  soap: ['morning', 'soap-theme', 'soap-love', 'inside', 'soap-tension', 'finale'],
  detective: ['morning', 'noir-theme', 'noir-office', 'inside', 'noir-tension', 'finale'],
  gentle: ['morning', 'gentle'],
};
/** Nobody told us which film it is: the first tune of a film betrays it. */
const kindOf = (name: Tune): (FilmKind | 'gentle')[] =>
  name === 'morning' ? [] : name === 'gentle' ? ['gentle'] : name.startsWith('soap') ? ['soap'] : name.startsWith('noir') ? ['detective'] : [];

const FADE = 0.28;

/** Plays one loop at a time and glides from one to the next. */
export class Music {
  private layers: Layer[] = [];
  /** Where the last tune was broken off, for the way back from a pause. */
  private rest: { name: Tune; skipped: number } | null = null;

  constructor(private readonly clock: DeskClock, private readonly graph: () => Graph | null, private readonly files: Library) {}

  expect(kind: FilmKind | 'gentle'): void {
    void SETS[kind].reduce((before, name) => before.then(() => this.files.get(name)).then(() => {}, () => {}), Promise.resolve());
  }

  tune(name: Tune | null, at: number): void {
    const now = this.clock.now();
    const same = this.layers.find((l) => l.name === name && (l.hushed || l.until === Infinity));
    if (same) return this.keep(same);
    for (const l of this.layers) {
      l.hushed = false;
      if (l.until > at) this.end(l, Math.max(at, now), FADE);
    }
    if (!name) return;
    const back = this.rest?.name === name && at < now + 1 ? this.rest.skipped : 0;
    this.rest = null;
    this.begin({ name, from: at, skipped: back, gain: null, source: null, until: Infinity, hushed: false, bin: null });
    if (name === 'morning') void this.files.get('soap-theme').then(() => this.files.get('noir-theme')).catch(() => {});
    for (const kind of kindOf(name)) this.expect(kind);
  }

  /** The scene is over, or the film pauses. */
  hush(): void {
    const now = this.clock.now();
    for (const l of [...this.layers]) {
      if (l.from > now + 0.02) this.drop(l);
      else if (l.until > now) {
        this.end(l, now + 0.15, 0.1);
        l.hushed = true;
      }
    }
  }

  /** The next scene begins and says nothing about music: what was playing plays on. */
  stay(): void {
    const now = this.clock.now(), last = this.layers.findLast((l) => l.hushed && l.until > now);
    if (last) this.keep(last);
  }

  /** The speakers are new (after a crash of the sound): what should be heard begins again on them. */
  rewire(): void {
    const playing = this.layers.find((l) => l.until === Infinity);
    for (const l of [...this.layers]) this.drop(l);
    if (playing) this.begin({ ...playing, skipped: this.place(playing), from: this.clock.now(), gain: null, source: null, bin: null });
  }

  // ----------------------------------------------------------------

  private begin(layer: Layer): void {
    this.layers.push(layer);
    const ready = this.files.now(layer.name);
    if (ready) return this.sound(layer, ready, layer.skipped > 0);
    void this.files.get(layer.name).then((file) => {
      const now = this.clock.now();
      if (!this.layers.includes(layer) || layer.until < now) return;
      const late = now > layer.from + 0.05;
      if (late) layer.from = now; // better the first bar a little later than the middle of the third
      this.sound(layer, file, late);
    }).catch(() => this.drop(layer));
  }

  private sound(layer: Layer, file: AudioBuffer, softly: boolean): void {
    const g = this.graph();
    if (!g) return;
    const at = this.clock.toAudio(layer.from), gain = g.ctx.createGain(), source = g.ctx.createBufferSource();
    gain.gain.value = softly ? 0 : 1;
    if (softly) gain.gain.setTargetAtTime(1, at, 0.12);
    gain.connect(g.music);
    source.buffer = file;
    source.loop = true;
    source.loopStart = BEFORE;
    source.loopEnd = BEFORE + ROUND[layer.name];
    source.connect(gain);
    source.start(at, BEFORE + layer.skipped);
    layer.gain = gain;
    layer.source = source;
    if (layer.until < Infinity) this.end(layer, layer.until, FADE);
  }

  private keep(layer: Layer): void {
    if (layer.bin) clearTimeout(layer.bin);
    layer.bin = null;
    layer.hushed = false;
    layer.until = Infinity;
    const at = this.clock.toAudio(this.clock.now());
    layer.gain?.gain.cancelScheduledValues(at);
    layer.gain?.gain.setTargetAtTime(1, at, 0.06);
  }

  private end(layer: Layer, at: number, fade: number): void {
    layer.until = at;
    const fader = layer.gain?.gain, now = this.clock.now();
    fader?.cancelScheduledValues(this.clock.toAudio(now));
    fader?.setTargetAtTime(0, this.clock.toAudio(at), fade);
    if (layer.bin) clearTimeout(layer.bin);
    layer.bin = setTimeout(() => {
      if (layer.hushed) this.rest = { name: layer.name, skipped: this.place(layer, layer.until) };
      this.drop(layer);
    }, (Math.max(0, at - now) + fade * 6) * 1000);
  }

  private place(layer: Layer, at = this.clock.now()): number {
    return Math.max(0, at - layer.from + layer.skipped) % ROUND[layer.name];
  }

  private drop(layer: Layer): void {
    if (layer.bin) clearTimeout(layer.bin);
    this.layers = this.layers.filter((l) => l !== layer);
    layer.source?.stop();
    layer.source?.disconnect();
    layer.gain?.disconnect();
  }
}
