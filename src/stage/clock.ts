/** The time inside a scene. It follows the clock of the sound, so that mouths and voices never drift apart. */
export class Clock {
  private zero = 0;
  private held: number | null = 0;
  constructor(private readonly now: () => number) {}
  /** Seconds since the scene began. */
  get u(): number {
    return this.held ?? this.now() - this.zero;
  }
  get running(): boolean {
    return this.held === null;
  }
  /** When second `u` of the scene is, on the clock of the sound. */
  at(u: number): number {
    return this.zero + u;
  }
  run(from: number): void {
    this.zero = this.now() - from;
    this.held = null;
  }
  hold(at = this.u): void {
    this.held = at;
  }
}
