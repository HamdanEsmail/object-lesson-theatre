import { mix } from './math';

/** The light on stage as plain numbers, so that one mood of light can fade into another. */
export interface Light {
  /** Red, green, blue (0 to 1) and strength. */
  ambient: Lamp; key: Lamp; left: Lamp; right: Lamp;
  keyAt: Spot3; leftAt: Spot3; rightAt: Spot3;
  /** From behind on the edges of the actors. */
  rimLeft: Lamp; rimRight: Lamp;
  /** What shines on the actors alone, however dark the room is. */
  lift: number;
  /** Dark edges of the picture, 0 to 1. */
  vignette: number;
  /** How much colour the eye still sees: 1 all of it, 0 only shades of grey. */
  colour: number;
}
type Lamp = [number, number, number, number];
type Spot3 = [number, number, number];

const lamp = (hex: number, strength: number): Lamp => {
  const c = (shift: number) => ((hex >> shift) & 255) / 255;
  return [c(16), c(8), c(0), strength];
};
const OFF = lamp(0xffffff, 0);

export const newLight = (o: Partial<Light> = {}): Light => ({
  ambient: lamp(0xffeeee, 1.5), key: lamp(0xfff0dc, 2.1), left: OFF, right: OFF,
  keyAt: [-5, 9, 9], leftAt: [-4, 3.6, 2], rightAt: [4, 3.6, 2], rimLeft: OFF, rimRight: OFF, lift: 0, vignette: 0.32, colour: 1, ...o,
});

/** What the word after `light` means, and the light of the sets. */
export const LIGHTS = {
  day: newLight({ ambient: lamp(0xffffff, 1.6), key: lamp(0xfff8ea, 2.1), vignette: 0.15 }),
  warm: newLight({ left: lamp(0xffa45a, 0.9), right: lamp(0xffa45a, 0.9), leftAt: [-3, 3.6, -2.4], rightAt: [3, 3.6, -2.4] }),
  cold: newLight({
    ambient: lamp(0x8fa6ff, 0.95), key: lamp(0xc4d6ff, 1.6), keyAt: [4, 8, 7], rimLeft: lamp(0x5fd8ff, 0.9), rimRight: lamp(0x7a6bff, 0.8), lift: 0.24, vignette: 0.45,
  }),
  red: newLight({
    ambient: lamp(0xff98a0, 0.8), key: lamp(0xffdcc4, 1.65), left: lamp(0xff2a3a, 1.3), right: lamp(0xff2a5a, 0.8), rimLeft: lamp(0xff3f6a, 1), rimRight: lamp(0xffa040, 0.8), lift: 0.26, vignette: 0.5,
  }),
  green: newLight({ ambient: lamp(0xb4e8b0, 0.85), key: lamp(0xc8ff9a, 1.6), left: lamp(0x6adf5a, 0.9), rimLeft: lamp(0x8aff5a, 0.8), lift: 0.2, vignette: 0.45 }),
  gold: newLight({ ambient: lamp(0xfff0dc, 1.35), key: lamp(0xffecc8, 2.4), left: lamp(0xffb850, 1), right: lamp(0xffb850, 1), vignette: 0.28 }),
  dark: newLight({ ambient: lamp(0x5a5f96, 0.42), key: lamp(0x8a96d8, 0.45), rimLeft: lamp(0x6a7aff, 0.7), rimRight: lamp(0xb06aff, 0.6), lift: 0.12, vignette: 0.75 }),
  /** So dark that the eye sees no colours any more, neither on the walls nor on faces. */
  grey: newLight({ ambient: lamp(0xb4bcd8, 0.62), key: lamp(0xc4ccec, 0.75), rimLeft: lamp(0xa0b0e0, 0.55), rimRight: lamp(0xa0b0e0, 0.55), lift: 0.16, vignette: 0.7, colour: 0 }),
  storm: newLight({
    ambient: lamp(0x9a90ff, 0.95), key: lamp(0xe6e0ff, 1.5), keyAt: [4, 8, 6], left: lamp(0xffa45a, 0.6), leftAt: [-3, 3.6, -2.4],
    rimLeft: lamp(0xffa050, 0.95), rimRight: lamp(0x7ab8ff, 1.1), lift: 0.3, vignette: 0.45,
  }),
  office: newLight({
    ambient: lamp(0xaebcec, 1.05), key: lamp(0xfff0dc, 1.45), keyAt: [-6, 7, 8], left: lamp(0xff3f86, 1.3), leftAt: [-4.6, 4.4, -2], right: lamp(0xffb45a, 1.1), rightAt: [1, 4, -1.6],
    rimLeft: lamp(0xff4f9a, 1), rimRight: lamp(0x3fd0e8, 0.85), lift: 0.42, vignette: 0.42,
  }),
  gentle: newLight({ ambient: lamp(0xffe0cc, 1.1), key: lamp(0xffe6c8, 1.45), left: lamp(0xffb87a, 0.9), vignette: 0.4 }),
  photo: newLight({ ambient: lamp(0xffffff, 3.14), key: lamp(0xffffff, 0), vignette: 0 }),
  burst: newLight({ ambient: lamp(0xffe2ea, 1.3), key: lamp(0xfff4e2, 2.5), keyAt: [-4, 7, 10], vignette: 0.25 }),
} satisfies Record<string, Light>;
export type LightName = keyof typeof LIGHTS;

const mixList = (a: number[], b: number[], k: number, into: number[]) => {
  for (let i = 0; i < a.length; i++) into[i] = mix(a[i]!, b[i]!, k);
};
export function mixLight(a: Light, b: Light, k: number, into: Light): Light {
  for (const name of ['ambient', 'key', 'left', 'right', 'keyAt', 'leftAt', 'rightAt', 'rimLeft', 'rimRight'] as const) mixList(a[name], b[name], k, into[name]);
  into.lift = mix(a.lift, b.lift, k);
  into.vignette = mix(a.vignette, b.vignette, k);
  into.colour = mix(a.colour, b.colour, k);
  return into;
}
/** A copy that may be written into. */
export const copyLight = (l: Light): Light => ({
  ambient: [...l.ambient], key: [...l.key], left: [...l.left], right: [...l.right],
  keyAt: [...l.keyAt], leftAt: [...l.leftAt], rightAt: [...l.rightAt],
  rimLeft: [...l.rimLeft], rimRight: [...l.rimRight], lift: l.lift, vignette: l.vignette, colour: l.colour,
});
