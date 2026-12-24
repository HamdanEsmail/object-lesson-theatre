import type { Paper } from '@shared/types';
import { type Art, ARTS } from '../../../shared/words';
import { LOUD } from '../fonts';
import { inkOf } from '../canvas';
import { liquidIn } from '../liquids';
import { artSvg } from './arts';
import { drawSvg } from './ink';
import { readSvg } from './svg';

export { artSvg } from './arts';
export { drawSvg } from './ink';
export { makeLabel } from './label';
export { type Sheet, makeSprite, sheetFrom, sheetOf, surfaceOf } from './sprite';

const PIXELS = 420;
const pictures = new Map<string, HTMLCanvasElement>();

/** The picture of a paper: drawn for this play, or a ready one, or a paper seal with its name. The same one every time. */
export function paperPicture(id: string, paper?: Paper): HTMLCanvasElement {
  const { svg, art = id, label = id } = paper ?? {};
  const liquid = liquidIn(label), key = svg ?? (art in ARTS || art === 'shadow' ? `${art} ${liquid?.plain ?? ''}` : `seal ${label}`);
  let picture = pictures.get(key);
  if (!picture) {
    if (svg && readSvg(svg).shapes.length) picture = drawSvg(svg, PIXELS);
    else picture = art in ARTS || art === 'shadow' ? drawSvg(artSvg(art as Art | 'shadow', liquid), PIXELS) : seal(label);
    pictures.set(key, picture);
  }
  return picture;
}

/** For what nobody has drawn: a seal of paper that at least says what it is. */
function seal(words: string): HTMLCanvasElement {
  const teeth = Array.from({ length: 36 }, (_, i) => {
    const r = i % 2 ? 80 : 92, a = (i / 18) * Math.PI;
    return `${(100 + Math.cos(a) * r).toFixed(1)},${(100 + Math.sin(a) * r).toFixed(1)}`;
  });
  const picture = drawSvg(`<svg viewBox="0 0 200 200"><polygon points="${teeth.join(' ')}" fill="#e8584f"/><circle cx="100" cy="100" r="70" fill="#f6c453"/><circle cx="100" cy="100" r="64" fill="#fff8ea"/></svg>`, PIXELS);
  const g = inkOf(picture), lines = words.split(/\s+/).slice(0, 3), longest = Math.max(...lines.map((l) => l.length), 3);
  const size = Math.min(72, 440 / longest);
  g.fillStyle = '#3a0a20';
  g.font = `${size}px ${LOUD}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  lines.forEach((l, i) => g.fillText(l, PIXELS / 2, PIXELS / 2 + (i - (lines.length - 1) / 2) * size * 1.02));
  return picture;
}
