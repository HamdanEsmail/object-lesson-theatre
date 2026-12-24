export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
/** The expiry of what was kept. */
export const NEVER = 8e15;

export const dayOf = (at: number): string => new Date(at).toISOString().slice(0, 10);
/** "January 15" */
export const dayInWords = (at: number): string => new Date(at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone: 'UTC' });
export const monthOf = (at: number): string => new Date(at).toISOString().slice(0, 7);

export const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** Runs a job with a clock: after `ms` its signal is aborted and the caller gets an error in any case. */
export async function within<T>(ms: number, what: string, job: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const stop = new AbortController();
  let clock: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    clock = setTimeout(() => {
      stop.abort();
      reject(new Error(`${what}: no answer within ${Math.round(ms / 1000)} s`));
    }, ms);
  });
  try {
    return await Promise.race([job(stop.signal), late]);
  } finally {
    clearTimeout(clock);
  }
}

/** For calls that cost next to nothing: tries again after a short pause. */
export async function retried<T>(tries: number, job: () => Promise<T>): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await job();
    } catch (error) {
      if (i >= tries) throw error;
      await sleep(500 * i);
    }
  }
}
