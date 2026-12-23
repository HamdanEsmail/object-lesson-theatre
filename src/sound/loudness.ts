/** How loud speech is and how wide a mouth opens for it. Plain arithmetic on samples. */

/** Loudness in LUFS (ITU-R BS.1770) of one channel that plays from two speakers. */
export function lufs(x: Float32Array, rate: number): number {
  const y = weigh(x, rate), block = Math.round(0.4 * rate), hop = Math.round(0.1 * rate);
  const powers: number[] = [];
  for (let i = 0; i === 0 || i + block <= y.length; i += hop) {
    let sum = 0;
    for (let j = i; j < Math.min(y.length, i + block); j++) sum += y[j]! * y[j]!;
    powers.push((2 * sum) / block);
  }
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
  const audible = powers.filter((p) => level(p) > -70);
  if (!audible.length) return -70;
  const gate = level(mean(audible)) - 10;
  return level(mean(audible.filter((p) => level(p) > gate)));
}
const level = (power: number) => -0.691 + 10 * Math.log10(power + 1e-12);

/** The K curve: a shelf for the head and a high pass for the rumble. */
function weigh(x: Float32Array, rate: number): Float32Array {
  const shelf = (() => {
    const a = 10 ** (3.99984 / 40), w = (2 * Math.PI * 1681.97) / rate, c = Math.cos(w), r = 2 * Math.sqrt(a) * (Math.sin(w) / (2 * 0.7071752));
    return [a * (a + 1 + (a - 1) * c + r), -2 * a * (a - 1 + (a + 1) * c), a * (a + 1 + (a - 1) * c - r), a + 1 - (a - 1) * c + r, 2 * (a - 1 - (a + 1) * c), a + 1 - (a - 1) * c - r];
  })();
  const high = (() => {
    const w = (2 * Math.PI * 38.13547) / rate, c = Math.cos(w), al = Math.sin(w) / (2 * 0.500327);
    return [(1 + c) / 2, -(1 + c), (1 + c) / 2, 1 + al, -2 * c, 1 - al];
  })();
  return biquad(biquad(x, shelf), high);
}

/** b0 b1 b2 a0 a1 a2 */
export function biquad(x: Float32Array, k: number[]): Float32Array {
  const [b0, b1, b2, , a1, a2] = k.map((v) => v / k[3]!) as [number, number, number, number, number, number];
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const x0 = x[i]!, y0 = b0 * x0 + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x0; y2 = y1; y1 = y0;
    y[i] = y0;
  }
  return y;
}

/** 50 values a second between 0 and 1: loud vowels open the mouth, pauses close it. */
export function mouth(x: Float32Array, rate: number): Float32Array {
  const step = rate / 50, out = new Float32Array(Math.ceil(x.length / step));
  for (let i = 0; i < out.length; i++) {
    const a = Math.round(i * step), b = Math.min(x.length, Math.round((i + 1) * step));
    let sum = 0;
    for (let j = a; j < b; j++) sum += x[j]! * x[j]!;
    out[i] = Math.sqrt(sum / Math.max(1, b - a));
  }
  const loud = [...out].sort((a, b) => a - b)[Math.floor(out.length * 0.95)] || 1e-6;
  for (let i = 0; i < out.length; i++) out[i] = Math.min(1, Math.max(0, out[i]! / loud - 0.06) ** 0.8);
  return out;
}

/** The mouth of somebody whose voice is missing: five syllables a second, some louder than others. */
export function babble(seconds: number): Float32Array {
  return Float32Array.from({ length: Math.ceil(seconds * 50) }, (_, i) => {
    const n = (i / 50) * 5.2, loud = 0.45 + 0.5 * Math.abs(Math.sin(Math.floor(n) * 12.9898));
    return loud * Math.abs(Math.sin(n * Math.PI));
  });
}
