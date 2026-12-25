/** The wires of the desk: three groups, a small room of cardboard, and a ceiling that nothing may touch. */
export interface Graph<Ctx extends BaseAudioContext = BaseAudioContext> {
  readonly ctx: Ctx;
  readonly voices: AudioNode;
  readonly noises: AudioNode;
  readonly music: AudioNode;
  /** The fader that ducks the music. */
  readonly fader: AudioParam;
  readonly volume: AudioParam;
}

/** How much of each group is heard back from the walls. The room is stereo and gives our mono files their width. */
const ECHO = { voices: 0.1, noises: 0.14, music: 0.16 };

export function wire<Ctx extends BaseAudioContext>(ctx: Ctx, volume: number): Graph<Ctx> {
  const gain = (value: number, to: AudioNode) => {
    const node = ctx.createGain();
    node.gain.value = value;
    node.connect(to);
    return node;
  };
  // A compressor of the browser adds its own make-up gain; the last fader takes it back and leaves one decibel of air.
  const last = gain(0.84, ctx.destination);
  const ceiling = ctx.createDynamicsCompressor();
  ceiling.threshold.value = -4;
  ceiling.knee.value = 2;
  ceiling.ratio.value = 20;
  ceiling.attack.value = 0.002;
  ceiling.release.value = 0.12;
  ceiling.connect(last);
  const master = gain(volume, ceiling);
  const room = ctx.createConvolver();
  room.buffer = cardboard(ctx);
  room.connect(master);
  const group = (echo: number, level: number) => {
    const node = gain(level, master);
    node.connect(gain(echo, room));
    return node;
  };
  const duck = group(ECHO.music, 1);
  return { ctx, voices: group(ECHO.voices, 1), noises: group(ECHO.noises, 0.9), music: duck, fader: duck.gain, volume: master.gain };
}

/** A quarter of a second of echo, different left and right. */
function cardboard(ctx: BaseAudioContext): AudioBuffer {
  const rate = ctx.sampleRate, n = Math.round(rate * 0.26), room = ctx.createBuffer(2, n, rate);
  let seed = 7;
  for (const side of [0, 1]) {
    const wall = room.getChannelData(side);
    let soft = 0;
    for (let i = 0; i < n; i++) {
      seed = (seed * 16807) % 2147483647;
      soft += ((seed / 1073741824 - 1) - soft) * 0.45; // cardboard swallows the highest notes
      wall[i] = i < rate * 0.004 ? 0 : soft * Math.exp((-7 * i) / n);
    }
  }
  return room;
}
