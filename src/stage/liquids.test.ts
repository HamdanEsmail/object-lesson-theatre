import { describe, expect, it } from 'vitest';
import { WATER, liquidIn } from './liquids';
import { artSvg } from './paper/arts';
import { BLUE, DEEP } from './paper/arts/pen';

describe('what a drop is made of', () => {
  it('takes the colour from the name', () => {
    expect(liquidIn('drop of coffee')?.plain).toBe('#a0623a');
    expect(liquidIn('Glass of MILK')?.pale).toBe('#ffffff');
    expect(liquidIn('orange juice')?.plain).toBe('#f79327');
  });
  it('leaves water blue, and does not find tea in a teapot or oil in foil', () => {
    for (const words of ['sweat', 'drop of water', 'the rain', 'teapot', 'tin foil', 'greasy puddle']) expect(liquidIn(words)).toBeNull();
    expect(WATER.plain).toBe('#4aa3e8');
  });
  it('paints the ready pictures of a drop and a puddle in it', () => {
    const coffee = liquidIn('coffee');
    for (const art of ['drop', 'puddle'] as const) {
      const svg = artSvg(art, coffee);
      expect(svg).toContain(coffee!.deep);
      expect(svg).not.toContain(BLUE);
      expect(svg).not.toContain(DEEP);
      expect(artSvg(art)).toContain(BLUE);
    }
    expect(artSvg('ice', coffee)).toBe(artSvg('ice'));
  });
});
