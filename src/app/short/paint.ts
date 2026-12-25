import type { Caption } from '../../stage/api';
import type { Shape } from './shape';

/** What stands on the pictures of the short film besides the stage. */
export interface Words {
  question: string;
  title: string;
  /** Where the whole film can be seen, or where one makes one's own: the house, and the way to the film on a line of its own. */
  address: string[];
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

export function painter(canvas: HTMLCanvasElement, { W, H, top, high }: Shape, words: Words) {
  const g = canvas.getContext('2d', { alpha: false })!, tall = H > W, wide = W - (tall ? 56 : 160);
  const lines = (text: string, size: number, face: string, width = wide, weight = 400): string[] => {
    g.font = `${weight} ${size}px ${face}`;
    return broken(text, width, (t) => g.measureText(t).width);
  };
  /** The largest letters with which it needs no more lines than that. */
  const fitted = (text: string, size: number, face: string, width: number, most: number): { size: number; lines: string[] } => {
    for (; ; size *= 0.92) {
      const found = lines(text, size, face, width);
      if (size < 20 || (found.length <= most && found.every((l) => g.measureText(l).width <= width))) return { size, lines: found };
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

  const velvet = () => {
    const ground = g.createRadialGradient(W / 2, H * 0.88, 0, W / 2, H * 0.88, W * 0.75);
    ground.addColorStop(0, '#a12a55');
    ground.addColorStop(0.6, '#5a1430');
    ground.addColorStop(1, '#2a0817');
    g.fillStyle = ground;
    g.fillRect(0, 0, W, H);
  };
  /** The question on a slip of paper. It is on the first picture already, because that one stands in the chat before anybody plays the film. */
  const slip = () => {
    g.save();
    const { size, lines: rows } = fitted(words.question, tall ? 58 : 50, HAND, tall ? W - 90 : W * 0.62, 2);
    const w = Math.max(...rows.map((l) => g.measureText(l).width)) + size * 1.1, h = rows.length * size + size * 0.6;
    g.translate(W / 2, tall ? Math.max(h / 2 + 12, top / 2 + 6) : 26 + h / 2);
    g.rotate(-0.02);
    g.shadowColor = 'rgba(20,0,10,.5)';
    g.shadowBlur = 24;
    g.shadowOffsetY = 8;
    g.fillStyle = CREAM;
    g.beginPath();
    g.roundRect(-w / 2, -h / 2, w, h, 16);
    g.fill();
    g.shadowColor = 'transparent';
    g.fillStyle = '#2f55c8';
    g.textAlign = 'center';
    rows.forEach((l, i) => g.fillText(l, 0, -h / 2 + size * (1.02 + i)));
    g.restore();
  };
  const caption = ({ name, text }: Caption) => {
    g.textAlign = 'center';
    let size = tall ? 43 : 38, rows = lines(text, size, TEXT, wide, 800);
    if (tall && rows.length > 3) rows = lines(text, (size = 39), TEXT, wide, 800);
    const under = tall ? top + high + size * 2.1 : H - 34 - (rows.length - 1) * size * 1.12;
    rows.forEach((l, i) => outlined(l, W / 2, under + i * size * 1.12, '#ffe3c2', NIGHT, size * 0.24));
    if (!name) return;
    g.font = `400 ${size * 0.68}px ${LOUD}`;
    outlined(name, W / 2, under - size * 1.12, SUN, NIGHT, size * 0.22);
  };
  /** `t`: seconds since the film was over. The last picture stays behind the velvet. */
  const card = (stage: HTMLCanvasElement, t: number) => {
    if (tall) velvet();
    g.drawImage(stage, 0, top, W, high);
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
    const title = fitted(words.title, tall ? 104 : 92, SHOW, wide, 3), y = H * (tall ? 0.36 : 0.34);
    title.lines.forEach((l, i) => outlined(l, W / 2, y + (i - (title.lines.length - 1) / 2) * title.size * 1.1, SUN, '#5a0a1e', title.size * 0.17));
    const below = y + ((title.lines.length - 1) / 2) * title.size * 1.1;
    const say = words.whole ? 'See the whole film at' : 'Photograph your table and ask it anything at';
    const rows = lines(say, 36, TEXT, wide, 800);
    g.fillStyle = '#ffe3ea';
    rows.forEach((l, i) => g.fillText(l, W / 2, below + 110 + i * 44));
    g.fillStyle = CREAM;
    words.address.forEach((l, i) => {
      fitted(l, 44, LOUD, wide, 1);
      g.fillText(l, W / 2, below + 128 + rows.length * 44 + i * 54);
    });
    g.restore();
  };
  return {
    stage(stage: HTMLCanvasElement, spoken: Caption | null, asks: boolean) {
      if (tall) velvet();
      g.drawImage(stage, 0, top, W, high);
      if (asks || tall) slip(); // on a wide one it would hang in front of the scenes
      if (spoken) caption(spoken);
    },
    card,
  };
}
