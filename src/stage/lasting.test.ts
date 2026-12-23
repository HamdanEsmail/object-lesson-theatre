import { expect, it } from 'vitest';
import type { Film } from './pieces/api';
import { type Lasting, lasting } from './lasting';

const happens = (who: string, effect: Lasting['effect'], colour?: Lasting['colour']): Lasting => ({ who, effect, colour, amount: 1 });

it('what is cut or blown out stays so in the scenes after it, what swells does not', () => {
  const film = {} as Film;
  const cut = happens('apple', 'open', 'cream'), out = happens('candle', 'out');
  // the scenes are not always built in their order
  expect(lasting(film, 4, [out])).toEqual([]);
  expect(lasting(film, 2, [cut, happens('apple', 'swell')])).toEqual([]);
  expect(lasting(film, 5, [])).toEqual([cut, out]);
  expect(lasting(film, 3, [])).toEqual([cut]);
  expect(lasting({} as Film, 5, [])).toEqual([]);
});
