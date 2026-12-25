import type { Caption } from '../../stage/api';

/** What stands on the pictures of the short film besides the stage. */
export interface Words {
  question: string;
  title: string;
  /** Where the whole film can be seen, or where one makes one's own. */
  address: string;
  /** The film itself stays at the address. */
  whole: boolean;
}
type G = CanvasRenderingContext2D;

const SUN = '#ffd23f', CREAM = '#fffaf0', NIGHT = 'rgba(6,8,24,.92)';
const SHOW = 'Shrikhand', LOUD = '"Lilita One"', HAND = '"Gochi Hand"', TEXT = '"Baloo 2"';
export const letters = () => Promise.all([`100px ${SHOW}`, `40px ${LOUD}`, `60px ${HAND}`, `800 40px ${TEXT}`].map((font) => document.fonts.load(font)));

/** As few lines as fit, all about equally long. */
export function broken(text: string, wide: number, widthOf: (words: string) => number): string[] {
  const at = (width: number) => {
    const lines = [''];
    for (const word of text.split(' ')) {
      const longer = `${lines.at(-1)} ${word}`.trim();
      if (widthOf(longer) > width && lines.at(-1)) lines.push(word);
      else lines[lines.length - 1] = longer;
    }
    return lines;
  };
  const few = at(wide).length;
  let narrow = wide;
  while (few > 1 && narrow > wide * 0.4 && at(narrow * 0.96).length === few) narrow *= 0.96;
  return at(narrow);
}

export function painter(canvas: HTMLCanvasElement, words: Words) {
  const g = canvas.getContext('2d', { alpha: false })!, { width: W, height: H } = canvas, tall = H > W, k = Math.min(W, H) / 720;
  const wide = W - (tall ? 56 : 160) * k;
  const lines = (text: string, size: number, face: string, width = wide, weight = 400): string[] => {
    g.font = `${weight} ${size}px ${face}`;
    return broken(text, width, (t) => g.measureText(t).width);
  };
  /** The largest letters with which it needs no more lines than that. */
  const fitted = (text: string, size: number, face: string, width: number, most: number): { size: number; lines: string[] } => {
    for (; ; size *= 0.92) {
      const found = lines(text, size, face, width);
      if (size < 20 * k || (found.length <= most && found.every((l) => g.measureText(l).width <= width))) return { size, lines: found };
    }
  };
  const outlined = (text: string, x: number, y: number, fill: string, stroke: string, thick: number) => {
    g.lineJoin = 'round';
    g.strokeStyle = stroke;
    g.lineWidth = thick;
    g.strokeText(text, x, y);
    g.fillStyle = fill;
    g.fillText(text, x, y);
  };

  /** The question on a slip of paper. It is there from the first picture on, because that one stands in the chat before anybody plays it. */
  const slip = () => {
    g.save();
    const { size, lines: rows } = fitted(words.question, (tall ? 62 : 50) * k, HAND, tall ? wide - 60 * k : W * 0.62, 3);
    const w = Math.max(...rows.map((l) => g.measureText(l).width)) + size * 1.1, h = rows.length * size + size * 0.6;
    g.translate(W / 2, (tall ? 74 : 26) * k + h / 2);
    g.rotate(-0.02);
    g.shadowColor = 'rgba(20,0,10,.5)';
    g.shadowBlur = 24 * k;
    g.shadowOffsetY = 8 * k;
    g.fillStyle = CREAM;
    g.beginPath();
    g.roundRect(-w / 2, -h / 2, w, h, 16 * k);
    g.fill();
    g.shadowColor = 'transparent';
    g.fillStyle = '#2f55c8';
    g.textAlign = 'center';
    rows.forEach((l, i) => g.fillText(l, 0, -h / 2 + size * (1.02 + i)));
    g.restore();
  };
  const caption = ({ name, text }: Caption) => {
    g.textAlign = 'center';
    const size = (tall ? 45 : 38) * k, rows = lines(text, size, TEXT, wide, 800), under = H - (tall ? 118 : 34) * k - (rows.length - 1) * size * 1.12;
    rows.forEach((l, i) => outlined(l, W / 2, under + i * size * 1.12, '#ffe3c2', NIGHT, size * 0.24));
    if (!name) return;
    g.font = `400 ${size * 0.68}px ${LOUD}`;
    outlined(name, W / 2, under - size * 1.12, SUN, NIGHT, size * 0.22);
  };
  /** `t`: seconds since the film was over. The last picture stays behind the velvet. */
  const card = (stage: HTMLCanvasElement, t: number) => {
    g.drawImage(stage, 0, 0, W, H);
    const shut = Math.min(1, t / 0.35);
    const ground = g.createRadialGradient(W / 2, H * 0.3, 0, W / 2, H * 0.4, Math.max(W, H) * 0.75);
    ground.addColorStop(0, `rgba(138,29,66,${0.94 * shut})`);
    ground.addColorStop(1, `rgba(42,7,21,${0.98 * shut})`);
    g.fillStyle = ground;
    g.fillRect(0, 0, W, H);
    const pop = Math.min(1, Math.max(0, (t - 0.15) / 0.3));
    if (pop <= 0) return;
    g.save();
    g.globalAlpha = pop;
    g.textAlign = 'center';
    const title = fitted(words.title, (tall ? 104 : 92) * k, SHOW, wide, 3), y = H * (tall ? 0.36 : 0.34);
    title.lines.forEach((l, i) => outlined(l, W / 2, y + (i - (title.lines.length - 1) / 2) * title.size * 1.1, SUN, '#5a0a1e', title.size * 0.17));
    const below = y + ((title.lines.length - 1) / 2) * title.size * 1.1;
    const say = words.whole ? 'See the whole film at' : 'Photograph your table and ask it anything at';
    const rows = lines(say, 36 * k, TEXT, wide, 800);
    g.fillStyle = '#ffe3ea';
    rows.forEach((l, i) => g.fillText(l, W / 2, below + (110 + i * 44) * k));
    const address = fitted(words.address, 40 * k, LOUD, wide, 2);
    g.fillStyle = CREAM;
    address.lines.forEach((l, i) => g.fillText(l, W / 2, below + (122 + rows.length * 44) * k + i * address.size * 1.15));
    g.restore();
  };
  return {
    stage(stage: HTMLCanvasElement, spoken: Caption | null, asks: boolean) {
      g.drawImage(stage, 0, 0, W, H);
      if (asks) slip();
      if (spoken) caption(spoken);
    },
    card,
  };
}
