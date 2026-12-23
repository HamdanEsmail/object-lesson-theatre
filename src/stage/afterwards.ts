type Job = () => void;
let waiting: Job[] | null = null;

/**
 * Painting is what takes long when a scene is built. Whoever builds in steps collects it with `collecting` and does it
 * bit by bit; for everybody else it happens at once. A job may use what earlier jobs have painted.
 */
export function afterwards(job: Job): void {
  if (waiting) waiting.push(job);
  else job();
}

/** Builds something and gives back what is still to be painted, in the order in which it has to happen. */
export function collecting<T>(build: () => T): [T, Job[]] {
  const outer = waiting, jobs: Job[] = [];
  waiting = jobs;
  try {
    return [build(), jobs];
  } finally {
    waiting = outer;
  }
}
