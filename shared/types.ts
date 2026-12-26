import type { Art, Effect, FilmKind, Gesture, Mood, PieceId, Place, TimeOfDay, Voice, Wear, Weather } from './words';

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
  /** The scissors line: x, y, x, y, … in fractions of the photo, clockwise, 12 to 240 points, closed by itself. */
  outline: number[];
  /** Degrees to turn it clockwise so that it stands upright on a stage. 0 for things that already stand. */
  up: number;
  /** Its longest side in centimetres, roughly. The stage makes a teapot taller than a sugar cube with it. */
  cm: number;
  /** Average colour, #rrggbb. */
  colour: string;
  /** 0 to 1: how clean the cut is. From CAN_ACT on it may play a part; 0 is a second copy of another thing. */
  quality: number;
  /** What somebody takes the cut-out for who sees it alone on the stage and has never seen the photo. Missing until somebody has looked. */
  alone?: string;
}
export const CAN_ACT = 0.5;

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
  /** A step of the mechanism as a child would tell it. */
  simply?: string;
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
  /** The visitor's question had two halves, and only this one could be proven. `doubt` names the other. */
  half?: true;
  tone: Tone;
  /** Two sentences a ten-year-old understands. */
  answer: string;
  facts: Fact[];
  /** The mechanism: fact ids in the order of cause and effect. */
  chain: string[];
  /** Do these steps happen one after the other? Only then the family can be asked to put them in order. */
  ordered?: boolean;
  /** The one visible change that is the answer: "the skin is pulled into folds from below". */
  picture: string;
  /** What the family votes on. The question itself, or what happens next: "What keeps the tears away?" */
  ask: string;
  /** Three. Plain code shuffles them once; from then on their order is the same everywhere. */
  choices: SheetChoice[];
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
  /** Where the story lives. Without it in the room of the film, as in all shows before December 24. */
  place?: Place;
}

export interface Header {
  title: string;
  tagline: string;
  set: SetDress;
  /** The order of the scenes the writer is going to write, without title and stars. Checked before the first word is spoken. */
  plan: PieceId[];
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
  /** Who was cast for it, also for the narrator. The desk dresses the voice by it. */
  voice?: Voice;
}

/** What a pinned fact shows: what it says in plain words, the quote behind it and where that comes from. */
export interface PinnedFact {
  fact: string; // f2
  /** Missing in shows that were made before the cards had it. */
  say?: string;
  quote: string;
  site: string;
}

/** A scene that may go on stage. Lines without a clip are shown as captions and timed by their length. */
export interface ReadyScene extends Scene {
  clips: Clip[];
  /** Papers that had to be drawn and appear here for the first time, with their `svg`. */
  drawn: Paper[];
  /** One for each fact that a `pin` of this scene names. */
  pins: PinnedFact[];
  /** Nothing usable came out: the stage goes on with the next number. */
  skip?: boolean;
}

// ---------------------------------------------------------------- what the app sees (Convex queries return these)

export interface Step {
  key: string;
  label: string; // "Cutting out the salt shaker"
  partner: 'Claude' | 'Daytona' | 'Firecrawl' | 'TinyFish' | 'Wikipedia' | 'AssemblyAI' | 'Convex';
  startedAt: number;
  endedAt: number | null;
  /** The place where something is being read: "The Scientist". Never a quote: it could give the answer away. */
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

/** The first six are the gate's reasons (writer/gate.ts). */
export type ShowProblem =
  | 'care' | 'unsafe' | 'private' | 'advice' | 'opinion' | 'nonsense'
  | 'no-sources' | 'closed' | 'limit' | 'error';

/** How far the film has come on the device that plays it. That device reports it; the others follow. */
/** `voted`: the vote is over and the film goes on, but nobody knows the answer yet. */
export type Mark = 'before' | 'guess' | 'voted' | 'revealed' | 'finished';

export interface ShowView {
  code: string;
  kind: FilmKind;
  tone: Tone;
  question: string;
  /** `writing` from the first scene that is ready; `done` when the last one is. */
  status: 'reading' | 'writing' | 'done' | 'refused' | 'failed';
  mark: Mark;
  /** The device that asked plays the film and moves the mark. */
  yours: boolean;
  problem?: { kind: ShowProblem; say: string };
  photo: PhotoView;
  grumbles: Grumble[];
  /** Out as soon as the answer sheet is there. Same order as in the film; votes are indexes in this list. */
  ask: string | null;
  choices: { text: string }[];
  header: Header | null;
  /** Number of the last scene, known with the header. */
  last: number | null;
  /** For serious questions: whom one can talk to. */
  hint: string | null;
  /** Kept back until the mark is `finished`: answer, facts, sources, right choice. */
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
  /** The mechanism as two to four short steps in the right order, for "Now you explain it". */
  steps: string[];
  /** false: reasons rather than events, so there is no first and no last. */
  ordered?: boolean;
}

export type Round = 'before' | 'during' | 'after';

/** The votes. On other phones this is all that is known about the show. */
export interface Board {
  question: string;
  ask: string | null;
  choices: { text: string }[];
  mark: Mark;
  /** null until the mark is `revealed`. */
  right: number | null;
  votes: { name: string; round: Round; choice: number }[];
  /** Phones that are here and have not decided yet. */
  thinking: number;
}

export interface HouseView {
  open: boolean;
  /** Why not, in one sentence. */
  say: string | null;
  left: { you: number; today: number };
}

export type { Art, Effect, Gesture, Mood, PieceId, Voice, Wear };
