/** Pictures shorter than this are smooth. A little more than a sixtieth of a second, because phones are not exact. */
const SMOOTH = 21;
const MANY = 40;
/** Below this one sees single pixels. */
const COARSE = 1;

/**
 * How many pixels a picture has. It begins with as many as the screen can use and a phone can usually paint. When pictures
 * take too long there will be fewer of them, step by step and never again more: a picture that keeps changing its
 * sharpness is worse than a soft one. When fewer pixels do not help, the painting was not the reason, and it goes back.
 */
export class Sharpness {
  ratio: number;
  private readonly took: number[] = [];
  private before = { ratio: 0, ms: 0 };
  /** As sharp as it gets: only pictures that take longer than this start the search again. */
  private settled = 0;

  /** `area`: size of the picture on the page. `most`: how many real pixels may be painted. */
  constructor(density: number, area: number, most: number) {
    this.ratio = Math.max(Math.min(COARSE, density), Math.min(2, density, Math.sqrt(most / Math.max(1, area))));
  }

  /** Takes the time that a picture took, and says whether `ratio` has changed. */
  saw(ms: number): boolean {
    if (ms > 400) return false; // the page was away
    this.took.push(ms);
    if (this.took.length < MANY) return false;
    const usual = this.took.sort((a, b) => a - b)[MANY >> 1]!, { before } = this;
    this.took.length = 0;
    if (usual <= Math.max(SMOOTH, this.settled)) {
      before.ratio = 0;
      return false;
    }
    if (before.ratio && usual > before.ms * 0.92 && usual < before.ms * 1.1) {
      this.ratio = before.ratio;
      this.settled = usual * 1.25;
      before.ratio = 0;
      return true;
    }
    if (this.ratio <= COARSE) return false;
    this.before = { ratio: this.ratio, ms: usual };
    this.ratio = Math.max(COARSE, this.ratio * 0.82);
    return true;
  }
}
