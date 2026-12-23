import type { DeskClock } from './clock';

/** The music goes down by nine decibels while somebody speaks. */
export const DUCKED = 10 ** (-9 / 20);
/** Pauses shorter than this do not bring it back: it would pump. */
const PAUSE = 0.9;
const BEFORE = 0.18, DOWN = 0.06, UP = 0.3;

export interface Span {
  a: number;
  b: number;
}

/** Lines that follow each other closely count as one. */
export function together(spans: Span[]): Span[] {
  const out: Span[] = [];
  for (const s of [...spans].sort((p, q) => p.a - q.a)) {
    const last = out.at(-1);
    if (last && s.a - last.b < PAUSE) last.b = Math.max(last.b, s.b);
    else out.push({ ...s });
  }
  return out;
}

/** Moves the fader of the music. Every new line plans the whole curve anew. */
export class Duck {
  private readonly spans = new Set<Span>();
  private planned = false;
  constructor(private readonly clock: DeskClock, private readonly fader: () => AudioParam | null) {}

  add(span: Span): () => void {
    this.spans.add(span);
    this.plan();
    return () => {
      if (this.spans.delete(span)) this.plan();
    };
  }
  clear(): void {
    this.spans.clear();
    this.plan();
  }

  /** A scene brings its lines all at once: one plan for all of them is enough. */
  private plan(): void {
    if (this.planned) return;
    this.planned = true;
    queueMicrotask(() => {
      this.planned = false;
      this.draw();
    });
  }
  private draw(): void {
    const fader = this.fader(), now = this.clock.now();
    if (!fader) return;
    for (const s of this.spans) if (s.b < now) this.spans.delete(s);
    const at = (t: number) => this.clock.toAudio(t), talk = together([...this.spans]);
    // Nothing is ever read from the fader: browsers do not agree on what it answers in the middle of a curve.
    fader.cancelScheduledValues(at(now));
    if (!talk[0] || talk[0].a - BEFORE > now) fader.setTargetAtTime(1, at(now), UP);
    for (const { a, b } of talk) {
      fader.setTargetAtTime(DUCKED, at(Math.max(now, a - BEFORE)), DOWN);
      fader.setTargetAtTime(1, at(b + 0.1), UP);
    }
  }
}
