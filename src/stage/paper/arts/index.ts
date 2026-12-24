import type { Art } from '../../../../shared/words';
import type { Liquid } from '../../liquids';
import { body } from './body';
import { energy } from './energy';
import { nature } from './nature';
import { BLUE, DEEP, SKY, path } from './pen';
import { sky } from './sky';
import { table } from './table';
import { signs, things } from './things';
import { tiny } from './tiny';
import { water } from './water';

/** Somebody one cannot recognize: the dark figure of the line-up. */
const shadow = path('M100 12C130 12 138 40 132 68C158 82 170 118 168 196H32C30 118 42 82 68 68C62 40 70 12 100 12Z', '#1a1530') + path('M98 20C118 20 126 42 120 70C142 86 150 120 150 196H42C40 122 52 86 78 70C72 42 80 20 98 20Z', '#2c2548');

const PICTURES: Record<Art | 'shadow', string> = { ...water, ...sky, ...energy, ...tiny, ...body, ...nature, ...things, ...table, ...signs, shadow };

export const artSvg = (art: Art | 'shadow', liquid: Liquid | null = null): string => {
  const picture = liquid && WET.has(art) ? PICTURES[art].replaceAll(DEEP, liquid.deep).replaceAll(BLUE, liquid.plain).replaceAll(SKY, liquid.pale) : PICTURES[art];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${picture}</svg>`;
};
/** These may be of something else than water. */
const WET: ReadonlySet<string> = new Set(['drop', 'puddle']);
