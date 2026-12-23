/** Short words for shapes. A picture is a list of sheets of paper, the lowest one first, on a sheet of 200 by 200. */
export const INK = '#3a1330', CREAM = '#fff4de', WHITE = '#fffdf7';
export const RED = '#e0443c', ORANGE = '#f5862e', YELLOW = '#ffc93a', GREEN = '#62b04a', LEAF = '#3d8a45', TEAL = '#2ba6a3';
export const BLUE = '#3b91dd', DEEP = '#2567b8', SKY = '#8fd3f4', NAVY = '#263f7d', VIOLET = '#8d5bca', PINK = '#f78fa7', ROSE = '#d8557d';
export const FLESH = '#f0ae86', BLUSH = '#dd8464', STEEL = '#cdd7df', GREY = '#93a1b0', SLATE = '#56657a', WOOD = '#bf7e45', BROWN = '#7f4a2c';

export const path = (d: string, fill: string): string => `<path d="${d}" fill="${fill}"/>`;
export const line = (d: string, stroke: string, width: number): string => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round"/>`;
export const dot = (x: number, y: number, r: number, fill: string): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
export const egg = (x: number, y: number, a: number, b: number, fill: string, turn = 0): string =>
  `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${fill}"${turn ? ` transform="rotate(${turn} ${x} ${y})"` : ''}/>`;
export const ring = (x: number, y: number, r: number, stroke: string, width: number): string =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${stroke}" stroke-width="${width}"/>`;
export const slab = (x: number, y: number, w: number, h: number, round: number, fill: string): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${round}" fill="${fill}"/>`;
export const move = (how: string, ...inside: string[]): string => `<g transform="${how}">${inside.join('')}</g>`;
export const pale = (opacity: number, ...inside: string[]): string => `<g opacity="${opacity}">${inside.join('')}</g>`;
/** The same thing several times around a middle. */
export const around = (n: number, thing: (i: number) => string, x = 100, y = 100, from = 0): string =>
  Array.from({ length: n }, (_, i) => move(`rotate(${+(from + (360 / n) * i).toFixed(2)} ${x} ${y})`, thing(i))).join('');
/** A star or a wheel with teeth: `inner` and `outer` radius in turn. */
export const teeth = (n: number, outer: number, inner: number, fill: string, x = 100, y = 100, turn = -90): string => {
  const at = (i: number) => {
    const a = ((turn + (180 / n) * i) * Math.PI) / 180, r = i % 2 ? inner : outer;
    return `${(x + Math.cos(a) * r).toFixed(1)},${(y + Math.sin(a) * r).toFixed(1)}`;
  };
  return `<polygon points="${Array.from({ length: 2 * n }, (_, i) => at(i)).join(' ')}" fill="${fill}"/>`;
};
/** Light on wet or shiny things. */
export const shine = (x: number, y: number, a: number, b: number, turn = 0): string => pale(0.62, egg(x, y, a, b, WHITE, turn));
