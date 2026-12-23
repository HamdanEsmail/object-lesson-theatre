/** The part of an AudioContext that tells the time. */
export interface Ticker {
  readonly currentTime: number;
  readonly state: string;
  readonly outputLatency?: number;
  readonly baseLatency?: number;
}

/** Bigger gaps than this are real jumps; smaller ones are the audio clock moving in blocks. */
const JUMP = 0.12;
/** Bluetooth headphones are late by up to this much. */
const LATEST = 0.35;

/**
 * The time that everybody follows: what can be heard right now, in seconds of the audio clock. It is as smooth as the
 * clock of the page, stands still while the sound is interrupted, and never runs backwards.
 */
export class DeskClock {
  private last = 0;
  private seen = 0;
  private ticker: Ticker | null = null;
  /** Desk time minus the time of the ticker. */
  private offset = 0;
  private alone = false;

  /** `wall`: seconds of any clock that always runs. */
  constructor(private readonly wall: () => number) {
    this.seen = wall();
  }

  /** Follows this audio clock from now on, without a jump. */
  follow(ticker: Ticker): void {
    this.offset = this.now() - (ticker.currentTime - late(ticker));
    this.ticker = ticker;
    this.alone = false;
  }
  /** There is no sound on this device: the film goes on by the clock of the page. */
  goAlone(): void {
    this.now();
    this.alone = true;
  }

  now(): number {
    const wall = this.wall(), passed = Math.max(0, wall - this.seen);
    this.seen = wall;
    if (this.alone) return (this.last += passed);
    const t = this.ticker;
    if (!t || t.state !== 'running') return this.last;
    const heard = t.currentTime + this.offset - late(t);
    const guess = this.last + passed, wrong = heard - guess;
    // A clock that says it runs and does not (iOS after a phone call) stops the picture too.
    const next = Math.abs(wrong) > JUMP ? heard : guess + wrong * 0.1;
    return (this.last = Math.max(this.last, next));
  }

  /** Desk time as time of the audio clock, for start() and for automation. Never in the past. */
  toAudio(at: number): number {
    return this.ticker ? Math.max(this.ticker.currentTime, at - this.offset) : 0;
  }
  /** How long ago `at` was for the audio clock, 0 when it is still to come. */
  missed(at: number): number {
    return this.ticker ? Math.max(0, this.ticker.currentTime - (at - this.offset)) : 0;
  }
}

function late(t: Ticker): number {
  const n = t.outputLatency || t.baseLatency || 0;
  return n > 0 && n < 2 ? Math.min(LATEST, n) : 0;
}
