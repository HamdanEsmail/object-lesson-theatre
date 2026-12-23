import type { Problem } from './script';
import { countWords, isLine, isMove } from './script';
import type { Header, Line, Scene, Script, Sheet } from './types';
import { AUTOMATIC, NARRATOR, SHADOW } from './words';

/** The rules of a good play that plain code can check. The numbers come from two rounds of judged test plays. */
export const LIMITS = {
  title: 5,
  tagline: 12,
  castMin: 3,
  castMax: 5,
  intro: 8,
  wake: 26,
  line: 18,
  playMin: 110,
  playMax: 230,
  choice: 7,
  storyScenesBeforeGuess: 5,
} as const;

const spoken = (scenes: Scene[]) => scenes.flatMap((s) => s.beats.filter(isLine));

/** Everything that is seen or heard before the family has voted. */
function beforeGuess(script: Script): string[] {
  const { header, scenes } = script;
  const guess = scenes.findIndex((s) => s.piece === 'guess');
  const early = guess < 0 ? scenes : scenes.slice(0, guess + 1);
  return [
    header.title, header.tagline, header.set.neon,
    ...header.cast.flatMap((r) => [r.name, r.part, r.intro]),
    ...early.flatMap((s) => [
      ...s.beats.map((b) => (isLine(b) ? b.text : (b.text ?? ''))),
      s.opts.ask ?? '',
    ]),
  ];
}

/** The words of the answer that slipped out before the vote. */
export function leaks(script: Script, secret: string[]): string[] {
  const early = beforeGuess(script).join(' \n ').toLowerCase();
  return secret.filter((word) => new RegExp(`(^|[^a-z])${word.toLowerCase().replace(/[^a-z0-9 ]/g, '.')}`).test(early));
}

/** Returns what has to be rewritten. An empty list means the play may go on stage. */
export function lint(script: Script, sheet: Sheet): Problem[] {
  const out: Problem[] = [];
  const broken = (where: string, say: string) => out.push({ level: 'broken', where, say });
  const { header, scenes } = script;
  const at = (s: Scene) => `scene ${s.n} (${s.piece})`;
  const known = new Set(sheet.facts.map((f) => f.id));

  lintHeader(header, broken);

  const written = scenes.filter((s) => !AUTOMATIC.includes(s.piece));
  const where = (piece: string) => written.findIndex((s) => s.piece === piece);
  const only = (piece: string) => written.filter((s) => s.piece === piece).length;

  if (written[0]?.piece !== 'wake') broken('scenes', 'the first scene must be wake');
  if (written.at(-1)?.piece !== 'end') broken('scenes', 'the last scene must be end');
  for (const piece of ['guess', 'inside', 'truth'] as const) {
    if (only(piece) !== 1) broken('scenes', `there must be exactly one ${piece}, not ${only(piece)}`);
  }
  if (where('guess') > LIMITS.storyScenesBeforeGuess + 1) broken('scenes', 'the guess comes too late');
  if (where('guess') < 2) broken('scenes', 'the story needs at least one scene between wake and guess');

  const bigs = written.flatMap((s, i) => s.beats.filter(isMove).filter((m) => m.big).map(() => i));
  if (bigs.length !== 1) broken('scenes', `exactly one move must be marked *!, not ${bigs.length}`);
  else {
    if (bigs[0]! <= where('guess')) broken('scenes', 'the big moment *! must come after the guess');
    if (bigs[0]! >= where('truth')) broken('scenes', 'the big moment *! must come before truth');
  }

  for (const s of written) {
    for (const line of s.beats.filter(isLine)) {
      if (countWords(line.text) > LIMITS.line) broken(at(s), `too long (${countWords(line.text)} words): ${line.text}`);
      for (const f of line.facts) if (!known.has(f)) broken(at(s), `there is no fact ${f}`);
    }
    if (s.piece === 'inside') {
      if (s.beats.filter(isMove).length < 2) broken(at(s), 'inside needs at least two moves of its rig');
      if (!s.beats.filter(isLine).some((l) => l.facts.length)) broken(at(s), 'the lines inside must name their facts');
    }
    if (s.piece === 'guess') lintGuess(s, broken);
    if (s.piece === 'truth') {
      const first = s.beats.find(isLine);
      if (!first) broken(at(s), 'truth needs a line that gives the answer');
      else if (!first.facts.length) broken(at(s), 'the answer must name its facts');
      if (!s.opts.stamp) broken(at(s), 'truth needs stamp=, one to three words');
    }
  }

  const wake = written[0];
  if (wake) {
    const n = spoken([wake]).reduce((sum, l) => sum + countWords(l.text), 0);
    if (n > LIMITS.wake) broken(at(wake), `wake has ${n} words, at most ${LIMITS.wake}`);
  }
  const total = spoken(written).reduce((sum, l) => sum + countWords(l.text), 0);
  if (total > LIMITS.playMax) broken('scenes', `${total} words in all, at most ${LIMITS.playMax}`);
  if (total < LIMITS.playMin) broken('scenes', `only ${total} words in all, at least ${LIMITS.playMin}`);

  for (const role of header.cast) {
    const busy = written.some((s) => s.beats.some((b) => (isLine(b) ? b.who === role.id : b.args.includes(role.id))));
    if (!busy) broken('cast', `${role.id} has nothing to do`);
  }
  for (const word of leaks(script, sheet.secret)) broken('secret', `"${word}" gives the answer away before the guess`);
  return out;
}

function lintHeader(header: Header, broken: (where: string, say: string) => void) {
  const { cast } = header;
  if (!header.title || countWords(header.title) > LIMITS.title) broken('title', `one to ${LIMITS.title} words`);
  if (countWords(header.tagline) > LIMITS.tagline) broken('tagline', `at most ${LIMITS.tagline} words`);
  if (cast.length < LIMITS.castMin || cast.length > LIMITS.castMax) broken('cast', `${LIMITS.castMin} to ${LIMITS.castMax} roles, not ${cast.length}`);
  if (cast.filter((r) => r.body.startsWith('t')).length < 2) broken('cast', 'at least two roles must be things from the photo');
  const twice = (all: string[]) => all.find((x, i) => all.indexOf(x) !== i);
  const body = twice(cast.map((r) => r.body));
  if (body) broken('cast', `${body} plays two roles`);
  const voice = twice(cast.map((r) => r.voice));
  if (voice) broken('cast', `two roles have the voice ${voice}`);
  for (const r of cast) if (countWords(r.intro) > LIMITS.intro) broken('cast', `the intro of ${r.id} has more than ${LIMITS.intro} words`);
}

function lintGuess(s: Scene, broken: (where: string, say: string) => void) {
  const at = `scene ${s.n} (guess)`;
  const choices = s.choices ?? [];
  if (choices.length !== 3) broken(at, `three choices, not ${choices.length}`);
  if (choices.filter((c) => c.right).length !== 1) broken(at, 'exactly one choice is right (+)');
  if (choices.filter((c) => c.common && !c.right).length !== 1) broken(at, 'exactly one wrong choice is (common)');
  for (const c of choices) if (countWords(c.text) > LIMITS.choice) broken(at, `at most ${LIMITS.choice} words: ${c.text}`);
  const who = choices.map((c) => c.who).filter((w) => w !== SHADOW);
  if (new Set(who).size !== who.length) broken(at, 'every choice needs its own figure');
}

/** All lines of the play in order, for the check against the sources and for captions. */
export const allLines = (script: Script): { scene: number; beat: number; line: Line }[] =>
  script.scenes.flatMap((s) => s.beats.flatMap((b, beat) => (isLine(b) && b.who !== undefined ? [{ scene: s.n, beat, line: b }] : [])));

export const isNarrator = (line: Line): boolean => line.who === NARRATOR;
