import { vi } from 'vitest';

/** An AudioContext made of paper, for tests: it writes down what it is asked to do, and its time moves when we say so. */
export class Param {
  readonly log: { what: string; value: number; at: number }[] = [];
  constructor(public value: number) {}
  setTargetAtTime(value: number, at: number) {
    this.log.push({ what: 'to', value, at });
  }
  cancelScheduledValues(at: number) {
    this.log.push({ what: 'cancel', value: 0, at });
    // As in a browser: only what is still to come is forgotten.
    for (let i = this.log.length - 2; i >= 0; i--) if (this.log[i]!.what === 'to' && this.log[i]!.at >= at) this.log.splice(i, 1);
  }
  /** Where the fader is heading at a time. */
  goal(at: number): number {
    return this.log.filter((l) => l.what === 'to' && l.at <= at).at(-1)?.value ?? this.value;
  }
}
class Knot {
  gain = new Param(1);
  threshold = new Param(0); knee = new Param(0); ratio = new Param(0); attack = new Param(0); release = new Param(0);
  buffer: Paper | null = null;
  to: Knot[] = [];
  connect(k: Knot) {
    this.to.push(k);
    return k;
  }
  disconnect() {
    this.to = [];
  }
}
export class Source extends Knot {
  loop = false; loopStart = 0; loopEnd = 0;
  onended: (() => void) | null = null;
  started: { at: number; from: number; long: number | undefined } | null = null;
  stopped: number | null = null;
  start(at = 0, from = 0, long?: number) {
    this.started = { at, from, long };
  }
  stop(at = 0) {
    this.stopped = at;
  }
}
export class Paper {
  constructor(readonly length: number, readonly sampleRate: number, private readonly sides = [new Float32Array(length)], readonly url = '') {}
  get duration() {
    return this.length / this.sampleRate;
  }
  getChannelData(i: number) {
    return (this.sides[i] ??= new Float32Array(this.length));
  }
  copyToChannel(x: Float32Array, i: number) {
    this.sides[i] = x.slice();
  }
}

export class Invented extends EventTarget {
  static all: Invented[] = [];
  /** Phones begin only when they feel like it. */
  static willing = true;
  currentTime = 0;
  state = 'suspended';
  sampleRate = 48_000;
  destination = new Knot();
  sources: Source[] = [];
  resumed = 0;
  stuck = false;
  constructor() {
    super();
    Invented.all.push(this);
  }
  turn(state: string) {
    if (this.state === state) return;
    this.state = state;
    this.dispatchEvent(new Event('statechange'));
  }
  async resume() {
    this.resumed++;
    if (Invented.willing && this.state !== 'closed') this.turn('running');
  }
  async suspend() {
    this.turn('suspended');
  }
  async close() {
    this.turn('closed');
  }
  createGain() { return new Knot(); }
  createConvolver() { return new Knot(); }
  createDynamicsCompressor() { return new Knot(); }
  createBuffer(sides: number, length: number, rate: number) {
    return new Paper(length, rate, Array.from({ length: sides }, () => new Float32Array(length)));
  }
  createBufferSource() {
    const s = new Source();
    this.sources.push(s);
    return s;
  }
}

/** The answers of the network: a promise that never comes, an error, or a file with a name. */
export type Answer = 'never' | 'broken' | 'torn' | number;
export const answers = new Map<string, Answer>();

export function invent() {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] });
  Invented.all = [];
  Invented.willing = true;
  answers.clear();
  const page = Object.assign(new EventTarget(), { hidden: false }), window = new EventTarget();
  vi.stubGlobal('document', page);
  vi.stubGlobal('addEventListener', window.addEventListener.bind(window));
  vi.stubGlobal('navigator', { userAgent: 'test', audioSession: { type: 'auto' } });
  vi.stubGlobal('AudioContext', Invented);
  vi.stubGlobal('OfflineAudioContext', class extends Invented {
    constructor(_: number, readonly length: number, private readonly rate: number) {
      super();
      if (length === 1) Invented.all.pop(); // that one only turns files into samples
    }
    async startRendering() {
      return this.createBuffer(2, this.length, this.rate);
    }
    async decodeAudioData(b: ArrayBuffer) {
      const [seconds] = new Float32Array(b);
      if (seconds! < 0) throw new Error('not a sound');
      const x = Float32Array.from({ length: Math.round(seconds! * this.rate) }, (_v, i) => 0.3 * Math.sin((i * 2 * Math.PI * 150) / this.rate));
      return new Paper(x.length, this.rate, [x]);
    }
  });
  vi.stubGlobal('fetch', async (url: string) => {
    const answer = answers.get(url) ?? 30;
    if (answer === 'never') return new Promise(() => {});
    if (answer === 'broken') throw new Error('no network');
    return { ok: true, arrayBuffer: async () => new Float32Array([answer === 'torn' ? -1 : answer]).buffer };
  });
  return { page, window };
}

/** Lets time pass, for the page and for the speakers. */
export async function pass(seconds: number) {
  for (let t = 0; t < seconds - 1e-9; t += 0.02) {
    for (const ctx of Invented.all) if (ctx.state === 'running' && !ctx.stuck) ctx.currentTime += 0.02;
    await vi.advanceTimersByTimeAsync(20);
  }
}
