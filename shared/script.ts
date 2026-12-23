import { type RigId, ORGANS, RIGS } from './rigs';
import type { Beat, Choice, Header, Line, Move, Paper, Role, Scene, Script, SetDress, Sheet } from './types';
import {
  ACTS, ARTS, AUDIENCE, AUTOMATIC, COLOURS, EFFECTS, GESTURES, MOODS, NARRATOR, PIECES, PLACES, SHADOW, TIMES, VOICES, WEARS,
  WEATHERS,
  type Art, type Gesture, type Mood, type PieceId, type TimeOfDay, type Verb, type Voice, type Wear, type Weather,
} from './words';

/**
 * Reads a screenplay while it is still being written. One statement per line:
 *
 *   TITLE: The Wrinkled Napkin
 *   PLAN: wake, meet, grill, guess, evidence, inside, truth, button, end
 *   CAST: pott = t1 | Inspector Pott | the detective | voice=noir | wears=fedora,trench | intro=Always close to boiling.
 *   PAPER: vessel = blood vessel | art=vessel
 *   SCENE: grill | who=water
 *   pott (stern, slam, to water): You soaked her! {f1}
 *   * shake water
 *   *! squeeze vessel
 *   + ? = Somebody inside pulled
 *
 * Nothing in it is ever executed. A word that is not in the vocabulary is dropped and noted as a problem.
 */

export interface Problem {
  /**
   * `broken` has to be rewritten, or the scene stays out. `clumsy` should be rewritten, but leaving the scene out would be
   * worse. `dropped` was left out by the reader, and the play still works.
   */
  level: 'broken' | 'clumsy' | 'dropped';
  where: string;
  say: string;
  /** The fault lies outside of this scene, so rewriting the scene would only ruin it. */
  elsewhere?: true;
}

export type ReaderEvent = { type: 'header'; header: Header } | { type: 'scene'; scene: Scene } | { type: 'problem'; problem: Problem };

/** Title and star cards: scenes 1 and 2. */
const OPENING = 2;
const DEFAULT_SET: SetDress = { neon: '', weather: 'clear', time: 'evening', props: [] };
const MAX_LINE = 400;

const has = <T extends object>(table: T, key: string): key is Extract<keyof T, string> => Object.hasOwn(table, key);
const plain = (s: string) => s.replace(/[\u2018\u2019]/g, '’').replace(/[\u201C\u201D]/g, '"').replace(/\*\*|__|`/g, '').trim();
const slug = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9?]+/g, '-').replace(/^-|-$/g, '');
const words = (s: string) => s.split(/\s+/).filter(Boolean);

/** "a | b | c=d" -> [["a","b"], {c:"d"}] */
function bars(s: string): { bare: string[]; named: Record<string, string> } {
  const bare: string[] = [];
  const named: Record<string, string> = {};
  for (const part of s.split('|').map((p) => p.trim())) {
    const m = /^([a-z][a-z0-9]*)\s*=\s*(.*)$/i.exec(part);
    if (m) named[m[1]!.toLowerCase()] = m[2]!.trim().replace(/^"(.*)"$/, '$1');
    else if (part) bare.push(part);
  }
  return { bare, named };
}

const listed = <T extends string>(s: string | undefined, table: object): T[] =>
  (s ?? '').split(/[,\s]+/).map((w) => w.toLowerCase()).filter((w): w is T => Object.hasOwn(table, w));

const oneOf = <T extends string>(s: string | undefined, all: readonly T[], or: T): T =>
  all.find((w) => w === s?.trim().toLowerCase()) ?? or;

export class ScriptReader {
  readonly problems: Problem[] = [];
  private header: Header = { title: '', tagline: '', set: { ...DEFAULT_SET }, plan: [], cast: [], papers: [] };
  private headerSent = false;
  private rest = '';
  private scene: Scene | null = null;
  /** The wake scene comes first on stage (0); title and star cards follow it (1, 2) and are sent with the header. */
  private next = 0;
  private events: ReaderEvent[] = [];

  /** With a header the reader only takes scenes, numbered from `n` on: that is how a rewritten scene is read. */
  constructor(known?: { header: Header; n: number }) {
    if (!known) return;
    this.header = known.header;
    this.headerSent = true;
    this.next = known.n;
  }

  /** Takes the next piece of text and returns what became complete with it. */
  push(text: string): ReaderEvent[] {
    this.rest += text;
    const lines = this.rest.split('\n');
    this.rest = lines.pop() ?? '';
    for (const line of lines) this.read(line);
    return this.take();
  }

  /** The text is over: the last scene is complete too. */
  end(): ReaderEvent[] {
    if (this.rest) this.read(this.rest);
    this.rest = '';
    if (!this.headerSent) this.sendHeader();
    this.closeScene();
    return this.take();
  }

  private take(): ReaderEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  private note(level: Problem['level'], say: string) {
    const problem = { level, where: this.scene ? `scene ${this.scene.n} (${this.scene.piece})` : 'header', say };
    this.problems.push(problem);
    this.events.push({ type: 'problem', problem });
  }

  private read(raw: string) {
    const line = plain(raw).slice(0, MAX_LINE);
    if (!line || line.startsWith('#') || line.startsWith('//') || line.startsWith('---')) return;
    const key = /^(TITLE|TAGLINE|SET|PLAN|CAST|PAPER|SCENE|TRY)\s*:\s*(.*)$/i.exec(line);
    if (key) return this.statement(key[1]!.toUpperCase(), key[2]!);
    if (!this.scene) return this.note('dropped', `outside of a scene: ${line}`);
    if (/^\*/.test(line)) return this.move(line);
    if (/^[-+]\s/.test(line)) return this.choice(line);
    return this.line(line);
  }

  private statement(key: string, value: string) {
    if (key === 'SCENE') return this.openScene(value);
    if (key === 'TRY') {
      if (this.scene) this.scene.tryIt = value;
      return;
    }
    if (this.headerSent) return this.note('dropped', `${key} after the first scene`);
    if (key === 'TITLE') this.header.title = value.replace(/^"|"$/g, '');
    if (key === 'TAGLINE') this.header.tagline = value.replace(/^"|"$/g, '');
    if (key === 'SET') this.header.set = this.setDress(value);
    if (key === 'PLAN') this.header.plan = this.plan(value);
    if (key === 'CAST') this.role(value);
    if (key === 'PAPER') this.paper(value);
  }

  private setDress(value: string): SetDress {
    const { named } = bars(value), place = (named.place ?? '').toLowerCase();
    if (place && !has(PLACES, place)) this.note('dropped', `there is no place "${place}"; known: ${Object.keys(PLACES).join(', ')}`);
    return {
      neon: (named.neon ?? '').slice(0, 16),
      weather: oneOf<Weather>(named.weather, WEATHERS, 'clear'),
      time: oneOf<TimeOfDay>(named.time, TIMES, 'evening'),
      props: (named.props ?? '').split(',').map(slug).filter(Boolean).slice(0, 3),
      ...(has(PLACES, place) ? { place } : {}),
    };
  }

  private plan(value: string): PieceId[] {
    return value.toLowerCase().split(/[^a-z]+/).filter((word): word is PieceId => {
      if (!word) return false;
      const known = has(PIECES, word) && !AUTOMATIC.includes(word as PieceId);
      if (!known) this.note('dropped', `there is no scene "${word}" to plan`);
      return known;
    });
  }

  private role(value: string) {
    const m = /^([^=|]+)=\s*(.*)$/.exec(value);
    if (!m) return this.note('broken', `CAST without "id = body": ${value}`);
    const id = slug(m[1]!);
    const { bare, named } = bars(m[2]!);
    const body = (bare[0] ?? '').replace(/\s+/g, '').toLowerCase();
    if (!/^(t\d+|paper:[a-z0-9-]+)$/.test(body)) return this.note('broken', `${id} has no body: use t1, t2 … or paper:drop`);
    const voice = (named.voice ?? '').toLowerCase();
    if (!has(VOICES, voice)) this.note('broken', `${id} needs one of the voices, not "${named.voice ?? ''}"`);
    const role: Role = {
      id, body,
      name: bare[1] ?? id,
      part: bare[2] ?? '',
      voice: has(VOICES, voice) ? (voice as Voice) : 'crisp',
      wears: listed<Wear>(named.wears, WEARS).slice(0, 3),
      intro: named.intro ?? '',
    };
    if (named.really) role.really = named.really;
    this.header.cast.push(role);
  }

  private paper(value: string) {
    const m = /^([^=|]+)=\s*(.*)$/.exec(value);
    if (!m) return this.note('dropped', `PAPER without "id = label": ${value}`);
    const id = slug(m[1]!);
    const { bare, named } = bars(m[2]!);
    const paper: Paper = { id, label: bare[0] ?? id };
    const art = (named.art ?? '').toLowerCase();
    if (has(ARTS, art)) paper.art = art as Art;
    else if (named.draw) paper.draw = named.draw;
    else if (has(ARTS, id)) paper.art = id as Art;
    else paper.draw = named.art ?? paper.label;
    this.header.papers.push(paper);
  }

  private openScene(value: string) {
    if (!this.headerSent) this.sendHeader();
    this.closeScene();
    const { bare, named } = bars(value.replace(/^\d+[.)]?\s*/, ''));
    const first = words(bare[0] ?? '')[0]?.toLowerCase() ?? '';
    const known = has(PIECES, first) && !AUTOMATIC.includes(first as PieceId);
    const n = this.next;
    this.next = n === 0 ? OPENING + 1 : n + 1;
    this.scene = { n, piece: known ? (first as PieceId) : 'meet', opts: named, beats: [] };
    if (!known) this.note('broken', `there is no scene "${first}"`);
    if (this.scene.piece === 'guess') this.scene.choices = [];
  }

  private closeScene() {
    if (!this.scene) return;
    const scene = this.scene;
    this.scene = null;
    this.events.push({ type: 'scene', scene });
  }

  private sendHeader() {
    this.headerSent = true;
    this.events.push({ type: 'header', header: this.header });
    for (const scene of openingScenes(this.header)) this.events.push({ type: 'scene', scene });
  }

  private known(id: string): boolean {
    return (
      id === SHADOW || this.header.cast.some((r) => r.id === id) || this.header.papers.some((p) => p.id === id)
    );
  }
  private isRole = (id: string) => this.header.cast.some((r) => r.id === id);
  private isPaper = (id: string) => this.header.papers.some((p) => p.id === id) || has(ARTS, id);

  private line(raw: string) {
    const m = /^([a-z0-9?][\w ’'-]*?)\s*(?:\(([^)]*)\))?\s*(?:\{([^}]*)\})?\s*:\s*(.+)$/i.exec(raw);
    if (!m) return this.note('dropped', `not a line, a move or a choice: ${raw}`);
    let who = slug(m[1]!);
    if (/^(voice|voice-over|storyteller|announcer)$/.test(who)) who = NARRATOR;
    if (who !== NARRATOR && !this.isRole(who)) {
      const byName = this.header.cast.find((r) => slug(r.name) === who);
      if (!byName) return this.note('broken', `"${who}" speaks but is not in the cast`);
      who = byName.id;
    }
    const facts: string[] = (m[3] ?? '').split(/[,\s]+/).filter((f) => /^f\d+$/.test(f));
    const text = m[4]!.replace(/\{\s*(f\d+(?:\s*,\s*f\d+)*)\s*\}/g, (_, list: string) => {
      facts.push(...list.split(',').map((f) => f.trim()));
      return '';
    }).trim().replace(/^"(.*)"$/, '$1').replace(/\s+([.,!?])/g, '$1').replace(/\s{2,}/g, ' ').trim();
    if (!text) return;
    const line: Line = { k: 'line', who, mood: 'calm', text, facts: [...new Set(facts)] };
    for (const word of (m[2] ?? '').split(',').map((w) => w.trim().toLowerCase()).filter(Boolean)) {
      const to = /^to\s+(?:the\s+)?(.+)$/.exec(word);
      if (to) {
        const id = slug(to[1]!);
        if (id === AUDIENCE || id === 'audience') line.to = AUDIENCE;
        else if (this.known(id)) line.to = id;
      } else if (has(MOODS, word)) line.mood = word as Mood;
      else if (has(GESTURES, word)) line.gesture = word as Gesture;
      else this.note('dropped', `"${word}" is neither a mood nor a gesture`);
    }
    this.scene!.beats.push(line);
  }

  private move(raw: string) {
    const big = /^\*\s*!/.test(raw);
    const quoted = /"([^"]*)"/.exec(raw);
    const [verb = '', ...args] = words(raw.replace(/^\*\s*!?\s*/, '').replace(/"[^"]*"/, ' ')).map((w) =>
      w.toLowerCase().replace(/[.,;]$/, ''),
    );
    const move: Move = { k: 'move', verb, args, big };
    if (quoted) move.text = quoted[1]!;
    const wrong = this.checkMove(move);
    // Without its moves the paper model explains nothing: whoever checks the scene has to hear of it.
    if (wrong) return this.note(big ? 'broken' : this.scene!.piece === 'inside' ? 'clumsy' : 'dropped', `* ${verb} ${args.join(' ')}: ${wrong}`);
    this.scene!.beats.push(move);
  }

  /** The verbs of the rig inside, the general ones everywhere. Returns what is wrong, or null. */
  private checkMove(move: Move): string | null {
    const scene = this.scene!;
    const rigId = scene.piece === 'inside' ? (scene.opts.rig as RigId) : null;
    if (rigId && !has(RIGS, rigId)) return `there is no rig "${rigId}"`;
    const table: Record<string, Verb> = rigId ? { wait: ACTS.wait, ...RIGS[rigId].verbs } : ACTS;
    const verb = Object.hasOwn(table, move.verb) ? table[move.verb] : undefined;
    if (!verb) return `unknown ${rigId ? `move of the rig ${rigId}` : 'move'}; known: ${Object.keys(table).join(', ')}`;
    return matchArgs(verb.args, move, (kind, word) => this.fits(kind, word, scene));
  }

  /** A string: that is how the stage calls what was meant. */
  private fits(kind: string, word: string, scene: Scene): boolean | string {
    // `send hot 4` where `send s3 s4` is meant: the slot, its number and what stands in it are the same thing.
    const slot = (letter: string) => {
      const slots = Object.keys(scene.opts).filter((k) => k[0] === letter && /^.\d$/.test(k));
      return slots.find((k) => k === word || k === letter + word) ?? slots.find((k) => scene.opts[k] === word) ?? false;
    };
    switch (kind) {
      case 'who': return this.known(word);
      case 'role': return this.isRole(word);
      case 'paper': return this.isPaper(word) || this.isRole(word);
      case 'fact': return /^f\d+$/.test(word);
      case 'n': return /^\d{1,4}$/.test(word);
      case 'effect': return has(EFFECTS, word);
      case 'colour': return (COLOURS as readonly string[]).includes(word);
      case 'organ': return (ORGANS as readonly string[]).includes(word);
      case 'layer': return slot('l');
      case 'station': return slot('s');
      case 'row': return slot('r');
      case 'card': return slot('c');
      default: return kind === word || (/^[a-c]$/.test(kind) && scene.opts[kind] === word && kind);
    }
  }

  private choice(raw: string) {
    if (this.scene?.piece !== 'guess') return this.note('dropped', `a choice outside of the guess: ${raw}`);
    const right = raw.startsWith('+');
    let text = raw.slice(1).trim();
    const common = /\(common\)/i.test(text);
    text = text.replace(/\(common\)/i, '').trim();
    const m = /^([a-z0-9-]+|\?)\s*=\s*(.+)$/i.exec(text);
    const who = m ? slug(m[1]!) || SHADOW : SHADOW;
    const choice: Choice = { who: this.known(who) ? who : SHADOW, text: (m ? m[2]! : text).trim(), right, common };
    this.scene.choices!.push(choice);
  }
}

/** Checks words against a signature such as "who:role to?:left|right", and writes into the move what was meant by them. */
export function matchArgs(signature: string, move: Pick<Move, 'args' | 'text'>, fits: (kind: string, word: string) => boolean | string): string | null {
  const wanted = words(signature);
  // Who copies the signature writes `from:s1 to:s2`.
  const given = move.args.map((word) => word.replace(/^[a-z]+\??[:=](?=.)/, '')), meant: string[] = [];
  for (const want of wanted) {
    const [name = '', kinds = ''] = want.split(':');
    if (kinds === 'text') {
      if (move.text === undefined) return `needs words "in quotes"`;
      continue;
    }
    const word = given[0];
    const fit = word !== undefined && kinds.split('|').map((kind) => fits(kind, word)).find(Boolean);
    if (fit) meant.push(typeof fit === 'string' ? fit : word), given.shift();
    else if (!name.endsWith('?')) return word === undefined ? `${name.replace('?', '')} is missing (${kinds})` : `"${word}" does not fit (${kinds})`;
  }
  if (given.length) return `too much: ${given.join(' ')}`;
  move.args = meant;
  return null;
}

/** Title and star cards are written by plain code, so that every show opens the same grand way. */
export function openingScenes(header: Header): Scene[] {
  const say = (text: string): Line => ({ k: 'line', who: NARRATOR, mood: 'proud', text, facts: [] });
  const end = (s: string) => (/[.!?…]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);
  return [
    { n: 1, piece: 'title', opts: {}, beats: [say(`${end(header.title)} ${end(header.tagline)}`)] },
    {
      n: 2, piece: 'stars', opts: {},
      beats: header.cast.map((r) => say(`${end(r.name)} ${r.intro ? end(r.intro) : ''}`.trim())),
    },
  ];
}

/** The number of the last scene of a play, known as soon as its plan is. */
export const lastScene = (header: Header): number => header.plan.length + OPENING - 1;

/** Reads one rewritten scene. */
export function readScene(header: Header, n: number, text: string): { scene: Scene | null; problems: Problem[] } {
  const reader = new ScriptReader({ header, n });
  const events = [...reader.push(text), ...reader.end()];
  const first = events.find((e) => e.type === 'scene');
  return { scene: first?.type === 'scene' ? first.scene : null, problems: reader.problems };
}

/** When the rest of a play cannot be made: the plain answer and a bow, straight from the answer sheet. */
export function plainEnding(sheet: Sheet, from: number): Scene[] {
  const say = (text: string, facts: string[] = []): Line => ({ k: 'line', who: NARRATOR, mood: 'calm', text, facts });
  const sentences = sheet.answer.match(/[^.!?]+[.!?]+/g)?.map((s) => s.trim()) ?? [sheet.answer];
  const end: Scene = { n: from + 1, piece: 'end', opts: {}, beats: [say(sheet.doubt?.text ?? 'The actors had to leave early. The answer stays.')] };
  if (sheet.tryIt) end.tryIt = sheet.tryIt;
  return [
    { n: from, piece: 'truth', opts: sheet.tone === 'gentle' ? {} : { stamp: 'THE ANSWER' }, beats: sentences.map((s) => say(s, sheet.chain)) },
    end,
  ];
}

/** Reads a whole text at once. */
export function readScript(text: string): { script: Script; problems: Problem[] } {
  const reader = new ScriptReader();
  const events = [...reader.push(text), ...reader.end()];
  let header: Header | null = null;
  const scenes: Scene[] = [];
  for (const e of events) {
    if (e.type === 'header') header = e.header;
    if (e.type === 'scene') scenes.push(e.scene);
  }
  return { script: { header: header!, scenes: scenes.sort((a, b) => a.n - b.n) }, problems: reader.problems };
}

/** How long a line takes when nobody has spoken it yet. */
export const lineSeconds = (text: string): number => 0.45 + words(text).length * 0.36;

export const isLine = (b: Beat): b is Line => b.k === 'line';
export const isMove = (b: Beat): b is Move => b.k === 'move';
export const countWords = (s: string): number => words(s).length;
