import * as THREE from 'three';
import type { Colour } from '@shared/words';

const known = new Map<string, THREE.Color>();
/** Colours are read once and then reused, because crowds ask for them hundreds of times in every picture. */
export function mergeColour(css: string): THREE.Color {
  let c = known.get(css);
  if (!c) known.set(css, (c = new THREE.Color(css)));
  return c;
}

/** The colours that a script may name. */
export const PAINT: Record<Colour, string> = {
  red: '#ef4136', orange: '#f7882f', yellow: '#ffd23f', green: '#56b947', blue: '#2f8fe6', violet: '#8e57d6', brown: '#8a5230', grey: '#97a3b0', white: '#fffaf0', gold: '#f0b429', cream: '#fff0c4', pink: '#ff8fb4',
};
export const HOT = '#ff5a26', COLD = '#4aa8ff';
