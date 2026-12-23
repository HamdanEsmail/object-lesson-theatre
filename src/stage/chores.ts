/** Work that can pause at every `yield`, so that it fits between two pictures. */
export type Steps<T> = Generator<void, T, void>;

/** All of it in one go. */
export function atOnce<T>(steps: Steps<T>): T {
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

/** The same work, but somebody tidies up after every step, before a picture can be drawn. */
export function* tidying<T>(steps: Steps<T>, tidy: () => void): Steps<T> {
  for (;;) {
    const step = steps.next();
    tidy();
    if (step.done) return step.value;
    yield;
  }
}

interface Chore { rank: number; steps: Steps<unknown>; done(value: unknown): void; failed(why: unknown): void }

/** What has to be ready later is prepared here while the play goes on: a few milliseconds before each picture. */
export class Chores {
  private list: Chore[] = [];

  /** Work with a lower rank is done first, however late it came. */
  do<T>(rank: number, steps: Steps<T>): Promise<T> {
    return new Promise<T>((done, failed) => {
      this.list.push({ rank, steps, done: done as (value: unknown) => void, failed });
      this.list.sort((a, b) => a.rank - b.rank);
    });
  }
  get idle(): boolean {
    return !this.list.length;
  }
  /** At least one step, and more of them until the time is used up. A step that takes longer cannot be stopped. */
  work(ms: number, now: () => number = () => performance.now()): void {
    const until = now() + ms;
    do {
      const chore = this.list[0];
      if (!chore) return;
      try {
        const step = chore.steps.next();
        if (!step.done) continue;
        chore.done(step.value);
      } catch (why) {
        chore.failed(why);
      }
      this.list.splice(this.list.indexOf(chore), 1);
    } while (now() < until);
  }
  /** Nobody needs it any more. */
  drop(): void {
    this.list = [];
  }
}
