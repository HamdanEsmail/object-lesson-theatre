import * as THREE from 'three';
import { TAU } from './math';

/** Drawing helpers for everything that is painted on a canvas and hung on stage as paper. */
export type Ink = CanvasRenderingContext2D;

export const canvas = (w: number, h: number): HTMLCanvasElement => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
};
export const inkOf = (c: HTMLCanvasElement): Ink => c.getContext('2d')!;

/** A canvas with a drawing on it. */
export const painted = (w: number, h: number, draw: (g: Ink) => void): HTMLCanvasElement => {
  const c = canvas(w, h);
  draw(inkOf(c));
  return c;
};

/** The same shape in one colour. */
export const silhouette = (picture: HTMLCanvasElement, colour: string): HTMLCanvasElement =>
  painted(picture.width, picture.height, (g) => {
    g.drawImage(picture, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = colour;
    g.fillRect(0, 0, picture.width, picture.height);
  });

/** Lays a paper rim around a drawing. The drawing has to leave that much room at its edge. */
export const rimmed = (w: number, h: number, draw: (g: Ink) => void, rim = 9, colour = '#ffffff'): HTMLCanvasElement => {
  const picture = painted(w, h, draw);
  const flat = silhouette(picture, colour);
  return painted(w, h, (g) => {
    for (let i = 0; i < 28; i++) g.drawImage(flat, Math.cos((i / 28) * TAU) * rim, Math.sin((i / 28) * TAU) * rim);
    g.drawImage(picture, 0, 0);
  });
};

export const oval = (g: Ink, x: number, y: number, a: number, b: number, turn = 0): void => {
  g.beginPath();
  g.ellipse(x, y, Math.max(0.01, a), Math.max(0.01, b), turn, 0, TAU);
};
export const heart = (g: Ink, r: number): void => {
  g.beginPath();
  g.moveTo(0, r * 0.9);
  g.bezierCurveTo(-r * 1.35, -r * 0.1, -r * 0.72, -r * 1.02, 0, -r * 0.34);
  g.bezierCurveTo(r * 0.72, -r * 1.02, r * 1.35, -r * 0.1, 0, r * 0.9);
  g.closePath();
};
export const drop = (g: Ink, r: number): void => {
  g.beginPath();
  g.moveTo(0, -r * 1.5);
  g.bezierCurveTo(r * 0.3, -r * 0.7, r, -r * 0.1, r * 0.92, r * 0.5);
  g.bezierCurveTo(r * 0.8, r * 1.25, -r * 0.8, r * 1.25, -r * 0.92, r * 0.5);
  g.bezierCurveTo(-r, -r * 0.1, -r * 0.3, -r * 0.7, 0, -r * 1.5);
  g.closePath();
};
export const star = (g: Ink, r: number, points = 5, inner = 0.45): void => {
  g.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * TAU - Math.PI / 2;
    const k = i % 2 ? r * inner : r;
    g.lineTo(Math.cos(a) * k, Math.sin(a) * k);
  }
  g.closePath();
};

export const shade = (g: Ink, line: [number, number, number, number], stops: [number, string][]): CanvasGradient => {
  const s = g.createLinearGradient(...line);
  for (const [at, colour] of stops) s.addColorStop(at, colour);
  return s;
};
export const halo = (g: Ink, x: number, y: number, r0: number, r1: number, stops: [number, string][]): CanvasGradient => {
  const s = g.createRadialGradient(x, y, r0, x, y, r1);
  for (const [at, colour] of stops) s.addColorStop(at, colour);
  return s;
};
export const gold = (g: Ink, x0: number, y0: number, x1: number, y1: number): CanvasGradient =>
  shade(g, [x0, y0, x1, y1], [[0, '#fff0a8'], [0.3, '#e9b53a'], [0.55, '#b87a17'], [0.8, '#f3cf66'], [1, '#a8690f']]);

export const textureOf = (picture: HTMLCanvasElement, mips = true): THREE.CanvasTexture => {
  const t = new THREE.CanvasTexture(picture);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (!mips) {
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
  }
  return t;
};
