/** Lets at most `room` jobs run at the same time; the others wait in line. */
export function limited(room: number) {
  let busy = 0;
  const waiting: (() => void)[] = [];
  return async function <T>(job: () => Promise<T>): Promise<T> {
    if (busy >= room) await new Promise<void>((go) => waiting.push(go));
    else busy++;
    try {
      return await job();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else busy--;
    }
  };
}

/**
 * Things that are made side by side and needed in order. `take(n)` waits for number n; after `close` it returns null for
 * everything that never came.
 */
export class InOrder<T> {
  private there = new Map<number, T>();
  private waiting = new Map<number, (value: T | null) => void>();
  private closed = false;

  put(n: number, value: T) {
    const waiter = this.waiting.get(n);
    this.waiting.delete(n);
    if (waiter) waiter(value);
    else this.there.set(n, value);
  }

  close() {
    this.closed = true;
    for (const waiter of this.waiting.values()) waiter(null);
    this.waiting.clear();
  }

  take(n: number): Promise<T | null> {
    const value = this.there.get(n);
    if (value !== undefined) return Promise.resolve(value);
    if (this.closed) return Promise.resolve(null);
    return new Promise((done) => this.waiting.set(n, done));
  }
}
