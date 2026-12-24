import { expect, it } from 'vitest';
import type { Film } from './pieces/api';
import { type Lasting, lasting, seated } from './lasting';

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

it('who has turned grey, run empty or shrunk is so until the curtain, unless it is taken back', () => {
  const film = {} as Film, brown = happens('hair', 'tint', 'brown'), grey = happens('hair', 'tint', 'grey'), empty = happens('cup', 'drain'), full = happens('cup', 'fill', 'white');
  expect(lasting(film, 1, [brown, empty, happens('jar', 'shrink'), happens('finger', 'wrinkle')])).toEqual([]);
  expect(lasting(film, 2, [grey, full])).toEqual([brown, empty, happens('jar', 'shrink'), happens('finger', 'wrinkle')]);
  // only the last colour counts, and who was filled up again is no longer empty
  expect(lasting(film, 3, [happens('cup', 'drain'), happens('jar', 'grow'), happens('finger', 'smooth')])).toEqual([happens('jar', 'shrink'), happens('finger', 'wrinkle'), grey, full]);
  // poured out again and grown again: as in the beginning
  expect(lasting(film, 4, [])).toEqual([grey, happens('finger', 'smooth')]);
});

it('who broke stays broken', () => {
  const film = {} as Film, two = happens('glass', 'split');
  expect(lasting(film, 1, [happens('glass', 'crack'), two])).toEqual([]);
  expect(lasting(film, 2, [])).toEqual([two]);
});

it('who has sat down on somebody sits there in the scenes after it, until something takes them off', () => {
  const move = (verb: string, ...args: string[]) => ({ verb, args }), film = {} as Film;
  const at = (n: number, ...moves: { verb: string; args: string[] }[]) => [...seated(film, n, moves)];
  expect(at(3, move('sit', 'pen', 'box'), move('fx', 'moss', 'grow'))).toEqual([]);
  expect(at(4)).toEqual([['pen', 'box']]);
  // another one climbs up there: the first has to go
  expect(at(5, move('sit', 'cup', 'box'))).toEqual([['pen', 'box']]);
  expect(at(6, move('push', 'moss', 'cup'))).toEqual([['cup', 'box']]);
  expect(at(7, move('sit', 'cup', 'box'))).toEqual([]);
  // whoever is sat upon walks away, and nobody hangs in the air
  expect(at(8, move('go', 'box', 'moss'))).toEqual([['cup', 'box']]);
  expect(at(9)).toEqual([]);
});
