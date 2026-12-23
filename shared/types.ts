import type { Art, Effect, FilmKind, Gesture, Mood, PieceId, TimeOfDay, Voice, Wear, Weather } from './words';

export type { FilmKind } from './words';

/** Playful is the normal case. Gentle is for illness, death, war, grief: no jokes, no stamps, no slaps. */
export type Tone = 'playful' | 'gentle';

// ---------------------------------------------------------------- the photo

/** A rectangle in fractions of the photo's width and height, y down. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const MATERIALS = [
  'ceramic', 'glass', 'metal', 'plastic', 'wood', 'paper', 'cloth', 'food', 'plant', 'electronic', 'other',
] as const;
export type Material = (typeof MATERIALS)[number];

/** A thing on the visitor's table that was found, cut out and can act. */
export interface Thing {
  id: string; // t1, t2, …
  name: string; // "salt shaker"
  look: string; // "a small steel salt shaker with a dent"
  material: Material;
  box: Box;
  /** The scissors line: x, y, x, y, … in fractions of the photo, clockwise, 24 to 240 points, closed by itself. */
  outline: number[];
  /** Degrees to turn it clockwise so that it stands upright on a stage. 0 for things that already stand. */
  up: number;
  /** Its longest side in centimetres, roughly. The stage makes a teapot taller than a sugar cube with it. */
  cm: number;
  /** Average colour, #rrggbb. */
  colour: string;
  /** 0 to 1: how clean the cut is. */
  quality: number;
}

// ---------------------------------------------------------------- the answer

export interface Source {
  title: string;
  site: string;
  url: string;
}

/** One checked statement. A line in the play refers to it as {f1}. */
export interface Fact {
  id: string; // f1, f2, …
  kind: 'cause' | 'step' | 'evidence' | 'myth' | 'number' | 'doubt';
  say: string;
  /** Word for word from the source; plain code has found it on the page. */
  quote: string;
  source: number; // index in sources
}

export interface SheetChoice {
  text: string; // at most seven words
  right: boolean;
  /** The one that most people believe. Exactly one of the wrong ones. */
  common: boolean;
  /** Why it is wrong, or why it is right. One sentence. */
  why: string;
}

/** Everything the play may claim. */
export interface Sheet {
  question: string;
  tone: Tone;
  /** Two sentences a ten-year-old understands. */
  answer: string;
  facts: Fact[];
  /** The mechanism: fact ids in the order of cause and effect. */
  chain: string[];
  /** The one visible change that is the answer: "the skin is pulled into folds from below". */
  picture: string;
  /** What the family votes on. The question itself, or what happens next: "What keeps the tears away?" */
  ask: string;
  choices: SheetChoice[]; // three
  /** Words that would give the answer away. Nobody may say them before the guess. */
  secret: string[];
  doubt: { text: string; fact?: string } | null;
  /** A safe experiment for one minute at the table. */
  tryIt: string | null;
  sources: Source[];
}

// ---------------------------------------------------------------- the screenplay

export interface Role {
  id: string;
  /** A thing of the photo (t3) or a figure cut from paper (paper:drop, paper:<id of a PAPER>). */
  body: string;
  name: string; // "Inspector Pott"
  part: string; // "the detective"
  /** Its true part, when that must stay hidden until the guess is over. */
  really?: string;
  voice: Voice;
  wears: Wear[];
  intro: string; // read by the narrator on the star card
}

export interface Paper {
  id: string;
  label: string; // the words on its name tag
  art?: Art;
  /** Description for the illustrator when no ready picture fits. */
  draw?: string;
  /** Filled in later: the drawing, already cleaned. */
  svg?: string;
}

export interface SetDress {
  neon: string;
  weather: Weather;
  time: TimeOfDay;
  props: string[]; // ids of papers that stand around as scenery
}

export interface Header {
  title: string;
  tagline: string;
  set: SetDress;
  cast: Role[];
  papers: Paper[];
}

export interface Line {
  k: 'line';
  who: string; // role id or narrator
  mood: Mood;
  gesture?: Gesture;
  to?: string; // role id or us
  text: string;
  facts: string[];
}

export interface Move {
  k: 'move';
  verb: string;
  args: string[];
  /** Words in quotes. */
  text?: string;
  /** The one big silent moment in which the answer is seen for the first time. */
  big: boolean;
}

export type Beat = Line | Move;

export interface Choice {
  /** Who stands for it: a role, a paper, or ? for the dark figure. */
  who: string;
  text: string;
  right: boolean;
  common: boolean;
}

export interface Scene {
  n: number;
  piece: PieceId;
  opts: Record<string, string>;
  beats: Beat[];
  choices?: Choice[]; // guess
  tryIt?: string; // end
}

export interface Script {
  header: Header;
  scenes: Scene[];
}

/** A spoken line. */
export interface Clip {
  beat: number; // index in scene.beats
  url: string;
  seconds: number;
}

/** A scene that may go on stage. Lines without a clip are shown as captions and timed by their length. */
export interface ReadyScene extends Scene {
  clips: Clip[];
}

// ---------------------------------------------------------------- what the app sees (Convex queries return these)

export interface Step {
  key: string;
  label: string; // "Cutting out the salt shaker"
  partner: 'Claude' | 'Daytona' | 'Firecrawl' | 'AssemblyAI' | 'Convex';
  startedAt: number;
  endedAt: number | null;
  /** Something found on the way that is worth reading: a quote, a number. */
  note?: string;
}

export interface PhotoView {
  id: string;
  status: 'cutting' | 'ready' | 'failed';
  problem?: PhotoProblem;
  photoUrl: string | null;
  emptyUrl: string | null;
  width: number;
  height: number;
  things: Thing[];
  steps: Step[];
}
export type PhotoProblem = 'too-few-things' | 'only-people' | 'not-a-photo' | 'closed' | 'error';

export interface Grumble {
  thing: string;
  text: string;
  mood: Mood;
}

export interface ShowView {
  code: string;
  kind: FilmKind;
  question: string;
  status: 'reading' | 'writing' | 'playing' | 'done' | 'refused' | 'failed';
  problem?: { kind: 'unsafe' | 'private' | 'no-sources' | 'nonsense' | 'closed' | 'limit' | 'error'; say: string };
  photo: PhotoView;
  grumbles: Grumble[];
  /** Out as soon as the answer sheet is there. The right one is only named after the show. */
  choices: { text: string }[];
  header: Header | null;
  /** Kept back until the film is over: answer, facts, sources, right choice. */
  programme: Programme | null;
  steps: Step[];
  cost: { cents: number; seconds: number } | null;
  keep: boolean;
}

export interface Programme {
  answer: string;
  facts: Fact[];
  sources: Source[];
  doubt: string | null;
  tryIt: string | null;
  right: number; // index in choices
  why: string[];
}

export type { Art, Effect, Gesture, Mood, PieceId, Voice, Wear };
