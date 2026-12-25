import type * as THREE from 'three';
import type { Beat, Choice, Header, Move, Paper, ReadyScene, Thing } from '@shared/types';
import type { FilmKind, Mood, PieceId, Voice } from '@shared/words';
import type { Noise, Tune } from '../sound/names';

/**
 * The contract between the parts of the theatre.
 *
 * World units: the stage floor is y = 0, one unit is about the height of a head, an average actor is 2.6 units tall.
 * The audience looks from +z towards -z. Time is in seconds. Everything that is drawn is a function of time: calling the
 * same function twice with the same numbers gives the same picture, in any order. No Math.random, no Date, no state
 * that builds up from picture to picture; use `hash(seed)` for variety.
 */

export interface Cam {
  /** Where it stands, what it looks at, the vertical angle in degrees. */
  p: [number, number, number];
  l: [number, number, number];
  f: number;
  /** Tilt in radians. */
  roll?: number;
}

/** A picture cut from paper: white rim, a little thickness, a shadow. Made from an SVG or from any canvas. */
export interface PaperSprite {
  readonly id: string;
  readonly group: THREE.Group;
  /** Size in world units at scale 1. The origin is the middle of the lower edge. */
  readonly w: number;
  readonly h: number;
  /** A second one with the same picture, for crowds. Shares its texture. */
  clone(): PaperSprite;
  /** Brings it into a pose. Everything is optional and falls back to rest. */
  set(pose: PaperPose, t: number): void;
}

export interface PaperPose {
  x?: number; y?: number; z?: number;
  rx?: number; ry?: number; rz?: number;
  /** Scale. */
  k?: number;
  /** Bend sideways, curl forward, squash (flat and wide, negative is tall and thin), all around -1 to 1. */
  bend?: number; curl?: number; squash?: number;
  /** 0 to 1. */
  alpha?: number;
  /** Colour laid over it, and how much of it. */
  tint?: string; tintK?: number;
  /** Glows from inside, 0 to 1. */
  glow?: number;
  /** With a face when set. */
  face?: { mood: Mood; look?: [number, number]; mouth?: number } | null;
  hidden?: boolean;
}

/** Words on a paper strip, always facing the audience. */
export interface Label {
  readonly group: THREE.Group;
  readonly w: number;
  readonly h: number;
  set(pose: { x: number; y: number; z?: number; k?: number; alpha?: number; lit?: number }): void;
}

/** A move of the script with its time inside the scene. */
export interface TimedMove extends Pick<Move, 'verb' | 'args' | 'text' | 'big'> {
  a: number; // begins
  b: number; // is done
}

export interface Cue {
  t: number;
  noise?: Noise;
  tune?: Tune | null; // null fades the music out
  /** Loudness, 1 is normal. */
  gain?: number;
}

/** One of the thirteen paper models for the scene `inside`. */
export interface Rig {
  readonly group: THREE.Group;
  /** Draws the model at time u (seconds since the scene began) and says where the camera should stand. */
  draw(u: number): Cam;
  /** Noises that belong to the moves. */
  readonly cues: Cue[];
  /** What nobody may stand in front of, besides papers and names: the origin is the middle of the lower edge. */
  readonly matter?: readonly Pick<PaperSprite, 'group' | 'w' | 'h'>[];
  /** The highest point that has to stay in an upright picture, and how much it counts at the moment, 0..1. */
  readonly top?: { at: [number, number, number]; much: number };
}

export interface RigContext {
  kind: FilmKind;
  /** The options of the scene: which paper is `stuff`, what the label of `tube` says. */
  opts: Record<string, string>;
  moves: TimedMove[];
  /** Length of the scene in seconds. */
  length: number;
  seed: number;
  /** width / height of the picture. Under 1 it is a phone held upright: stack things instead of putting them side by side. */
  aspect: number;
  /** A paper of the play, a ready picture, or a role as a small paper figure. Every call gives a fresh one. */
  paper(id: string): PaperSprite;
  label(words: string): Label;
}
export type MakeRig = (ctx: RigContext) => Rig;

// ---------------------------------------------------------------- what the app may do

/** What the visitor's device knows about the photo. */
export interface TablePhoto {
  photo: ImageBitmap | HTMLImageElement | HTMLCanvasElement;
  empty: ImageBitmap | HTMLImageElement | HTMLCanvasElement | null;
  things: Thing[];
}

export interface Caption {
  who: string;
  name: string;
  text: string;
}

export interface StageEvents {
  /** The words to show under the picture; null when nobody speaks. */
  caption(c: Caption | null): void;
  /** The film stands still until `answer` is called. */
  guess(ask: string, choices: Choice[]): void;
  scene(n: number, piece: PieceId): void;
  /** The next scene is not there yet; the stage bridges the gap. */
  waiting(on: boolean): void;
  end(): void;
  /** Somebody touched a thing on the table. */
  tap(thing: string): void;
}

/** The sound desk, as the stage sees it. */
export interface SoundDesk {
  /** Seconds of the audio clock. */
  now(): number;
  /** Loads a spoken line. `loudness` has 50 values a second, 0 to 1, for the mouth. The more it knows, the better it sounds. */
  voice(url: string, line?: { part?: Voice; mood?: Mood; seconds?: number }): Promise<{ seconds: number; loudness: Float32Array; play(at: number): () => void }>;
  noise(name: Noise, at: number, gain?: number): void;
  tune(name: Tune | null, at: number): void;
  /** Stops everything that was planned. */
  hush(): void;
}

/** Everything that can be heard in a short film, planned at once: seconds from its beginning. */
export interface Score {
  seconds: number;
  voices: { url: string; at: number; line?: { part?: Voice; mood?: Mood; seconds?: number } }[];
  noises: { name: Noise; at: number; gain: number }[];
  /** null fades the music out. */
  tunes: { name: Tune | null; at: number }[];
}

/** The short version of the film, ready to be drawn into another canvas at any second and in any order. */
export interface Short {
  /** Where it ends and the card with the address begins. `score.seconds` includes the card. */
  seconds: number;
  /** So long the table still lies there with its question. */
  asks: number;
  score: Score;
  /** Draws second `t` into the canvas of the theatre and says what is spoken there. */
  draw(t: number): Caption | null;
  /** Gives the stage back. */
  close(): void;
}

export interface Theatre {
  /** The photo as a table in 3D, all things asleep. Used on the front page and in the dressing room. */
  showTable(table: TablePhoto): Promise<void>;
  /** One thing, or all of them one after the other, open their eyes. */
  wake(thing?: string): void;
  /** They look at a point of the canvas (0..1), or at the visitor. */
  lookAt(point: [number, number] | 'you'): void;
  /** Puts a mood on a thing for a while, for example while its bubble is shown. */
  act(thing: string, mood: Mood, seconds?: number): void;
  /** Where the head of a thing is on the canvas (0..1), to place a bubble. */
  where(thing: string): [number, number] | null;

  /** Prepares the film: puppets with costumes, sets, title. `showTable` comes first: the film begins on the table. */
  open(film: { kind: FilmKind; header: Header; seed: number; gentle: boolean }): Promise<void>;
  /** Scenes may come late and in any order; they are played by number, `skip` ones are passed over. */
  add(scene: ReadyScene): void;
  /** Which number ends the film. Known with the header; it can get smaller when a play has to be cut short. */
  last(n: number): void;
  play(): void;
  pause(): void;
  /** For the impatient: the next scene, at once. Does nothing while the audience votes. */
  next(): void;
  /** Goes on after the guess. null when nobody voted. */
  answer(choice: number | null): void;
  replay(): void;

  /** Draws one picture of one scene, for tests and posters. */
  still(scene: number, u: number): void;
  /** The short version in a size of its own; null when this play has none. The theatre rests until it is closed. `card`: seconds for the card at the end. */
  short(size: { w: number; h: number; ratio: number }, card: number): Promise<Short | null>;
  /** Length of a scene in seconds, 0 when it is not there. */
  lengthOf(scene: number): number;
  resize(): void;
  close(): void;
}

export type { Beat, Paper };
