import { describe, expect, it } from 'vitest';
import { pathBox, readPath } from './path';
import { readSvg, readTransform } from './svg';

const inSvg = (inside: string) => readSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${inside}</svg>`);
const CIRCLE = '<circle cx="10" cy="10" r="5" fill="#ff0000"/>';

describe('the border for drawings', () => {
  it('draws only the safe shapes of a drawing that wants more', () => {
    const attacks = [
      '<script>alert(1)</script>', '<script><circle cx="1" cy="1" r="9"/></script>', '<foreignObject><circle cx="1" cy="1" r="9"/><div onclick="x()"/></foreignObject>',
      '<image href="https://example.com/x.png" width="9" height="9"/>', '<use href="#a"/>', '<style>circle{fill:url(https://example.com)}</style>',
      '<text x="1" y="1">words</text>', '<animate attributeName="r" to="99"/>', '<a href="javascript:x()"><rect width="9" height="9"/></a>',
      '<!-- <rect width="9" height="9"/> -->', '<![CDATA[<rect width="9" height="9"/>]]>', '<defs><g><g><rect width="9" height="9"/></g></g></defs>',
    ];
    for (const attack of attacks) {
      const { shapes } = inSvg(attack + CIRCLE);
      expect(shapes, attack).toHaveLength(1);
      expect(shapes[0]!.fill).toBe('#ff0000');
    }
  });

  it('forgets handlers, styles and addresses on safe shapes', () => {
    const { shapes } = inSvg('<circle cx="5" cy="5" r="5" onload="x()" style="fill:url(#a)" href="https://example.com" fill="red"/>');
    expect(JSON.stringify(shapes)).not.toMatch(/example|url|x\(\)|onload|style/);
  });

  it('takes no colour that is an address', () => {
    expect(inSvg('<rect width="9" height="9" fill="url(https://example.com/a.svg#b)"/>').shapes).toHaveLength(0);
    expect(inSvg('<rect width="9" height="9" fill="url(#g)" stroke="#123456"/>').shapes[0]).toMatchObject({ fill: null, stroke: '#123456' });
    expect(inSvg('<rect width="9" height="9" fill="rgba(1, 2, 3, .5)"/>').shapes[0]!.fill).toBe('rgba(1, 2, 3, .5)');
  });

  it('gives up on rubbish instead of failing', () => {
    for (const text of ['', 'no svg at all', '<svg', '<svg viewBox="0 0 0 0"><path d="M"/></svg>', '<svg><circle r="1e999"/></svg>', '<__proto__><constructor>', '<g>'.repeat(9999)]) {
      expect(readSvg(text).shapes).toEqual([]);
    }
    expect(inSvg(CIRCLE.repeat(3000)).shapes.length).toBeLessThanOrEqual(400);
  });

  it('reads the view, or the size when there is none', () => {
    expect(readSvg('<svg viewBox="-10 5 300 100"></svg>').view).toEqual({ x: -10, y: 5, w: 300, h: 100 });
    expect(readSvg('<svg width="64px" height="32"></svg>').view).toEqual({ x: 0, y: 0, w: 64, h: 32 });
  });
});

describe('transforms and styles', () => {
  it('nests transforms from the outside in', () => {
    const { shapes } = inSvg(`<g transform="translate(100 50)"><g transform="scale(2)">${CIRCLE}</g></g>${CIRCLE}`);
    expect(shapes.map((s) => s.matrix)).toEqual([[2, 0, 0, 2, 100, 50], [1, 0, 0, 1, 0, 0]]);
  });
  it('turns around a point', () => {
    const [a, b, c, d, e, f] = readTransform('rotate(90 10 0)');
    // the point 20,0 goes to 10,10
    expect(a * 20 + c * 0 + e).toBeCloseTo(10);
    expect(b * 20 + d * 0 + f).toBeCloseTo(10);
  });
  it('inherits colours and multiplies opacity', () => {
    const [s] = inSvg('<g fill="#00ff00" opacity=".5"><rect width="9" height="9" opacity="0.5"/></g>').shapes;
    expect(s).toMatchObject({ fill: '#00ff00', opacity: 0.25 });
  });
});

describe('paths', () => {
  it('reads relative and packed notation', () => {
    expect(readPath('M10-5l5 5h10v-3z')).toEqual([['M', 10, -5], ['L', 15, 0], ['H', 25], ['V', -3], ['Z']]);
    expect(readPath('M0 0a5 5 0 0110 0')).toEqual([['M', 0, 0], ['A', 5, 5, 0, 0, 1, 10, 0]]);
    expect(readPath('m1 1 2 2')).toEqual([['M', 1, 1], ['L', 3, 3]]);
  });
  it('stops at what is no path', () => {
    expect(readPath('M0 0L5 5 url(x)')).toEqual([['M', 0, 0], ['L', 5, 5]]);
    expect(readPath('L5 5')).toEqual([]);
  });
  it('knows how much room it takes', () => {
    expect(pathBox(readPath('M10 10L30 40H5'))).toEqual([5, 10, 30, 40]);
  });
});
