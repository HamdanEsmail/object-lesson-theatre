/**
 * The short piece of a real film on the front page: which seconds of which scenes of "The Fall Guy", and what one reads
 * below. `node tools/trailer.mjs` films it, the front page plays it without sound.
 */
export const TRAILER_OF = 'the-fall-guy';
/** `high`: on a wide screen the words stand above, because the floor below has to be read. */
interface Cut { scene: string; from: number; to: number; name?: string; say: string; high?: true }
export const CUTS: readonly Cut[] = [
  { scene: 'wake', from: 3.1, to: 6.3, name: 'Tony Toast', say: 'Ow! Face down on the floor AGAIN!' },
  { scene: 'title', from: 2.4, to: 4, say: '' },
  { scene: 'meet', from: 0.9, to: 3.4, name: 'Tony Toast', say: 'Somebody’s doing this to me, Detective!' },
  { scene: 'guess', from: 1.2, to: 3, say: 'Who did it? First, everybody guesses.' },
  { scene: 'proof', from: 3.9, to: 6.5, say: 'Nobody touches him. And still…' },
  { scene: 'proof', from: 8, to: 9.8, name: 'Tony Toast', say: 'That… that was ME!' },
  { scene: 'inside', from: 6.8, to: 8.2, name: 'Detective Salt', say: 'One side tips over the table’s edge.', high: true },
  { scene: 'inside', from: 12.9, to: 15.6, name: 'Detective Salt', say: 'Half a turn, and the butter’s underneath.', high: true },
  { scene: 'truth', from: 10.7, to: 12.5, say: '' },
];
export const RATE = 24;
export const LONG = CUTS.reduce((sum, c) => sum + c.to - c.from, 0);

/** Which second of which cut is on the screen at second `t`. */
export function cutAt(t: number): { cut: Cut; at: number } {
  let left = t;
  for (const cut of CUTS) {
    const long = cut.to - cut.from;
    if (left < long) return { cut, at: cut.from + left };
    left -= long;
  }
  const last = CUTS.at(-1)!;
  return { cut: last, at: last.to };
}
