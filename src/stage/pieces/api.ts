import type * as THREE from 'three';
import type { Header, ReadyScene, Role } from '@shared/types';
import type { FilmKind, PieceId } from '@shared/words';
import type { Steps } from '../chores';
import type { Cam, Cue, Label, MakeRig, PaperSprite, TablePhoto } from '../api';
import type { Bits } from '../bits';
import type { Front } from '../front';
import type { Puppet } from '../puppet/body';
import type { Petals } from '../sets/burst';
import type { StageSet } from '../sets/kit';
import type { TableView } from '../table';
import type { TimedBeat } from '../timing';
import type { World } from '../world';

/**
 * How a set piece is written. A piece is a function that gets a scene and returns a `Staging`: something that can put
 * the whole stage into the state of second `u`, in any order, again and again.
 *
 *   // pieces/quarrel.ts: the shortest kind of piece, a talking scene with its own set, light and signature moment
 *   export const quarrel: Piece = {
 *     gaps: { head: 0.5, tail: 0.6 },
 *     make: (ctx) => talk(ctx, {
 *       set: ctx.film.kind === 'soap' ? 'villa' : 'office',
 *       light: 'warm',
 *       tighten: true,                                  // the camera comes closer with every line
 *       dress(u, { show, acts }) {                      // after the actors have been posed, before the picture is taken
 *         acts.mood.shake += 0.05 * pulse(u, lastLine(ctx)!.b, 0.5);
 *         show.part('mama')!.puppet.pose.y += 0.3 * pulse(u, 2, 0.5);
 *       },
 *       camera: (u, cam) => cam,                        // may change what the coverage has chosen
 *     }),
 *   };
 *
 * `talk` (talk.ts) does the blocking, moods, gestures, moves of the script, camera and captions of a talking scene. A piece
 * that wants none of that (title, inside) returns its own `Staging`. Register it in pieces/index.ts.
 *
 * Rules: never name a camera position, name who has to be in the picture and how close (`frame`). Nothing may depend on
 * the picture before. Sets, puppets and papers are shared between scenes: get them from `film`, show them in `draw`.
 */
export interface Piece {
  /** Silence before the first and after the last beat, in seconds. */
  gaps: { head: number; tail: number };
  make(ctx: PieceContext): Staging;
}

export interface Staging {
  /** Puts everything in its place for second `u` of the scene and says where the camera stands. */
  draw(u: number): Cam;
  /** A second picture over the first one, which stays as its ground: the star cards. null when there is none. */
  over?(u: number): Cam | null;
  readonly cues: Cue[];
  /** What `make` would take too long for. Done in steps before the first `draw`. */
  settle?(): Steps<void>;
}

export interface PieceContext {
  film: Film;
  scene: ReadyScene;
  beats: TimedBeat[];
  length: number;
  seed: number;
  /** Loudness of the voice of a beat at second `u` of the scene, 0 to 1. */
  loudness(beat: number, u: number): number;
}

export type SetId = 'villa' | 'office' | 'lineup' | 'gala' | 'tunnel';

/** Everything that lives as long as the film. */
export interface Film {
  readonly kind: FilmKind;
  readonly header: Header;
  readonly gentle: boolean;
  readonly calm: boolean;
  readonly seed: number;
  readonly world: World;
  readonly table: TablePhoto;
  /** The visitor's table with the actors still lying on it. */
  readonly view: TableView;
  readonly front: Front;
  /** Drops, smoke, sparkles, falling petals and confetti. Make `mesh.visible` true to see the last two. */
  readonly bits: Bits;
  readonly petals: Petals;
  readonly confetti: Petals;
  role(id: string): Role | undefined;
  /** The actor of a role. '?' is the dark figure. Hidden until a scene poses it. */
  actor(id: string): Puppet | undefined;
  /** Shows a set and hides all others. */
  set(id: SetId): StageSet;
  /** A fresh paper: a PAPER of the play, a ready picture, or a role as a small figure. */
  paper(id: string, height?: number): PaperSprite;
  /** The picture of a role or a paper, cut out, a few hundred pixels high. */
  picture(id: string): HTMLCanvasElement;
  /** Whether there is a real picture of it by now. Of a paper that is still being drawn only a seal with its name can be shown. */
  painted(id: string): boolean;
  label(words: string): Label;
  rig(id: string): MakeRig;
  /** Hangs something into the world that belongs to one scene. Everything is hidden before each picture. */
  hang<T extends THREE.Object3D>(o: T): T;
  /** Takes everything off the stage; every picture begins with that. */
  veil(): void;
}

export type Pieces = Record<PieceId, Piece>;
