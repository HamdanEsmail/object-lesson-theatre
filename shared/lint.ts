import type { Problem } from './script';
import { countWords, isLine, isMove } from './script';
import type { FilmKind, Header, Line, Scene, Script, Sheet } from './types';
import { type Mood, type PieceId, AUTOMATIC, NARRATOR, SHADOW } from './words';

/**
 * The rules of a good play that plain code can check. The numbers come from two rounds of judged test plays.
 *
 * A play goes on stage while its end is still being written. So the rules come in three helpings: `lintOpening` as soon
 * as the header is there, `lintScene` for every scene before it is let out, and `lintWhole` for what only the whole
 * play can show.
 */
export const LIMITS = {
  title: 5,
  tagline: 12,
  castMin: 3,
  castMax: 5,
  gentleCastMin: 2,
  intro: 10,
  wake: 26,
  line: 18,
  scene: 48,
  playMin: 110,
  playMax: 230,
  choice: 7,
  scenesMax: 11,
  storyScenesBeforeGuess: 5,
} as const;

/** What a gentle play may use. No jokes, no costumes, no stamp, no vote. */
export const GENTLE_PIECES: readonly PieceId[] = ['wake', 'meet', 'secret', 'inside', 'truth', 'end'];
export const GENTLE_MOODS: readonly Mood[] = ['calm', 'sad', 'loving', 'puzzled', 'happy', 'tired', 'scared'];
const ROUGH_MOVES = ['slap', 'arrest', 'faint', 'thunder', 'smoke', 'push', 'clear', 'petals'];

type Report = (where: string, say: string) => void;

const collect = (run: (broken: Report, clumsy: Report, elsewhere: Report) => void): Problem[] => {
  const out: Problem[] = [];
  run(
    (where, say) => out.push({ level: 'broken', where, say }),
    (where, say) => out.push({ level: 'clumsy', where, say }),
    (where, say) => out.push({ level: 'broken', where, say, elsewhere: true }),
  );
  return out;
};
/** So much too long is no better, but a family that waits for a second play waits a whole minute. */
const A_LITTLE = { title: 2, tagline: 6, intro: 5, scenesMax: 2 } as const;

const linesOf = (scenes: Scene[]) => scenes.flatMap((s) => s.beats.filter(isLine));
const wordsIn = (scenes: Scene[]) => linesOf(scenes).reduce((sum, l) => sum + countWords(l.text), 0);
const at = (s: Scene) => `scene ${s.n} (${s.piece})`;

/** Finds words of the answer in something that is seen or heard before the vote. */
export function leaksIn(texts: (string | undefined)[], secret: string[]): string[] {
  const all = texts.filter(Boolean).join(' \n ').toLowerCase();
  return secret.filter((word) => word && new RegExp(`(^|[^a-z])${word.toLowerCase().replace(/[^a-z0-9 ]/g, '.')}`).test(all));
}

const headerWords = (h: Header) => [h.title, h.tagline, h.set.neon, ...h.cast.flatMap((r) => [r.name, r.part, r.intro])];
/** Everything readable in a scene: lines, cards, signs, the question of the vote, labels of a rig and of its papers. */
const sceneWords = (s: Scene, h: Header) => [
  ...s.beats.map((b) => b.text),
  ...Object.values(s.opts),
  ...s.beats.filter(isMove).flatMap((m) => m.args).concat(Object.values(s.opts)).map((id) => h.papers.find((p) => p.id === id)?.label),
];

/** For an opening that has the answer in a small line, and for a second version that has it in its title again: the show goes on, without the words that say too much. */
export function withoutSecrets(h: Header, sheet: Sheet, kind: FilmKind): Header {
  if (sheet.tone === 'gentle') return h;
  const says = (text?: string) => leaksIn([text], sheet.secret).length > 0;
  return {
    ...h,
    title: says(h.title) ? (kind === 'soap' ? 'A Family Secret' : 'The Open Case') : h.title,
    tagline: says(h.tagline) ? '' : h.tagline,
    set: says(h.set.neon) ? { ...h.set, neon: '' } : h.set,
    cast: h.cast.map((r) => (says(r.intro) ? { ...r, intro: '' } : r)),
  };
}

/**
 * Before anything goes on stage: title, cast and the order of the scenes. `broken` costs a second play and the family another
 * minute, so it is only for what spoils the film. What is a little too long, or can be left out, is `clumsy`.
 */
export function lintOpening(header: Header, sheet: Sheet): Problem[] {
  return collect((broken, clumsy) => {
    const tooLong = (much: number, what: keyof typeof A_LITTLE) => (much > LIMITS[what] + A_LITTLE[what] ? broken : clumsy);
    const gentle = sheet.tone === 'gentle';
    const { cast, plan } = header;
    const title = countWords(header.title), tagline = countWords(header.tagline);
    if (!title) broken('title', `one to ${LIMITS.title} words`);
    if (title > LIMITS.title) tooLong(title, 'title')('title', `one to ${LIMITS.title} words, not ${title}`);
    if (tagline > LIMITS.tagline) tooLong(tagline, 'tagline')('tagline', `at most ${LIMITS.tagline} words, not ${tagline}`);
    const least = gentle ? LIMITS.gentleCastMin : LIMITS.castMin;
    if (cast.length < least || cast.length > LIMITS.castMax) broken('cast', `${least} to ${LIMITS.castMax} roles, not ${cast.length}`);
    if (cast.filter((r) => /^t\d/.test(r.body)).length < 2) broken('cast', 'at least two roles must be things from the photo');
    const twice = (all: string[]) => all.find((x, i) => all.indexOf(x) !== i);
    const body = twice(cast.map((r) => r.body));
    if (body) broken('cast', `${body} plays two roles`);
    const voice = twice(cast.map((r) => r.voice));
    if (voice) broken('cast', `two roles have the voice ${voice}`);
    for (const r of cast) if (countWords(r.intro) > LIMITS.intro) tooLong(countWords(r.intro), 'intro')('cast', `the intro of ${r.id} has more than ${LIMITS.intro} words`);
    if (plan.length > LIMITS.scenesMax) tooLong(plan.length, 'scenesMax')('plan', `at most ${LIMITS.scenesMax} scenes, not ${plan.length}`);
    lintPlan(plan, gentle, broken);
    const secret = gentle ? [] : sheet.secret, big = leaksIn([header.title, ...cast.flatMap((r) => [r.name, r.part])], secret);
    for (const word of leaksIn(headerWords(header), secret)) (big.includes(word) ? broken : clumsy)('secret', `"${word}" in the header gives the answer away`);
  });
}

function lintPlan(plan: PieceId[], gentle: boolean, broken: Report) {
  const where = (piece: PieceId) => plan.indexOf(piece);
  const count = (piece: PieceId) => plan.filter((p) => p === piece).length;
  if (plan[0] !== 'wake') broken('plan', 'the first scene must be wake');
  if (plan.at(-1) !== 'end') broken('plan', 'the last scene must be end');
  for (const piece of ['wake', 'inside', 'truth', 'end'] as const) {
    if (count(piece) !== 1) broken('plan', `there must be exactly one ${piece}, not ${count(piece)}`);
  }
  if (gentle) {
    for (const piece of plan) if (!GENTLE_PIECES.includes(piece)) broken('plan', `${piece} is too loud for a serious question`);
    return;
  }
  if (count('guess') !== 1) return broken('plan', `there must be exactly one guess, not ${count('guess')}`);
  if (where('guess') < 2) broken('plan', 'the story needs at least one scene between wake and guess');
  if (where('guess') > LIMITS.storyScenesBeforeGuess + 1) broken('plan', 'the guess comes too late');
  if (where('truth') < where('guess')) broken('plan', 'truth comes after the guess');
  const big = placeOfBigMoment(plan);
  if (big === null) broken('plan', 'between guess and truth there must be a proof or the inside: the answer is seen before it is said');
}

/** Where the one `*!` move belongs: in the proof if there is one, otherwise inside. */
export function placeOfBigMoment(plan: PieceId[]): PieceId | null {
  const between = plan.slice(plan.indexOf('guess') + 1, plan.indexOf('truth'));
  return between.includes('proof') ? 'proof' : between.includes('inside') ? 'inside' : null;
}

/** A scene may be left out, but what comes has to be in the plan behind everything that came before. */
function stillPlanned(piece: PieceId, before: Scene[], plan: PieceId[]): boolean {
  if (!plan.length) return true;
  let next = 0;
  for (const b of before) {
    const found = plan.indexOf(b.piece, next);
    if (found >= 0) next = found + 1;
  }
  return plan.indexOf(piece, next) >= 0;
}

/** Before a scene is let out. `before` are the written scenes that are already out. */
export function lintScene(s: Scene, before: Scene[], header: Header, sheet: Sheet): Problem[] {
  return collect((broken, clumsy, elsewhere) => {
    const gentle = sheet.tone === 'gentle';
    const here = at(s);
    const facts = new Set(sheet.facts.map((f) => f.id));
    const lines = s.beats.filter(isLine);
    const moves = s.beats.filter(isMove);
    if (!stillPlanned(s.piece, before, header.plan)) elsewhere(here, `the plan has no ${s.piece} here`);
    if (!s.beats.length && s.piece !== 'guess') broken(here, 'nothing happens in it');

    for (const line of lines) {
      if (countWords(line.text) > LIMITS.line) clumsy(here, `too long (${countWords(line.text)} words, at most ${LIMITS.line}): ${line.text}`);
      for (const f of line.facts) if (!facts.has(f)) broken(here, `there is no fact ${f}`);
    }
    for (const m of moves) if (m.verb === 'pin') for (const a of m.args) if (/^f\d/.test(a) && !facts.has(a)) broken(here, `there is no fact ${a}`);
    const n = wordsIn([s]);
    const most = s.piece === 'wake' ? LIMITS.wake : LIMITS.scene;
    if (n > most) clumsy(here, `${n} words, at most ${most}`);

    if (s.piece === 'inside') {
      if (!moves.some((m) => m.verb !== 'wait')) broken(here, 'nothing moves inside: show with at least two moves of the rig what the lines say');
      else if (moves.length < 2) clumsy(here, 'inside needs at least two moves of its rig');
      if (!lines.some((l) => l.facts.length)) broken(here, 'the lines inside must name their facts');
    }
    if (s.piece === 'truth') {
      const first = lines[0];
      if (!first) broken(here, 'truth needs a line that gives the answer');
      else if (!first.facts.length) broken(here, 'the answer must name its facts');
      if (!gentle && !s.opts.stamp) clumsy(here, 'truth needs stamp=, one to three words');
    }
    if (s.piece === 'guess') lintGuess(s, sheet, broken);

    const bigs = moves.filter((m) => m.big).length;
    if (gentle) lintGentle(lines, moves.map((m) => m.verb), here, broken);
    else if (s.piece === placeOfBigMoment(header.plan)) {
      if (bigs !== 1) broken(here, `the big moment belongs here: exactly one move is marked *!, not ${bigs}`);
    } else if (bigs) broken(here, 'the big moment *! belongs into the scene between guess and truth that shows the answer');

    const voted = before.some((b) => b.piece === 'guess');
    if (!gentle && !voted) {
      for (const word of leaksIn(sceneWords(s, header), sheet.secret)) broken(here, `"${word}" gives the answer away before the guess`);
    }
  });
}

/** The sheet owns the choices and their order; the play only gives each of them a face and may put it shorter. */
function lintGuess(s: Scene, sheet: Sheet, broken: Report) {
  const here = at(s);
  const choices = s.choices ?? [];
  if (choices.length !== sheet.choices.length) return broken(here, `${sheet.choices.length} choices, not ${choices.length}`);
  choices.forEach((c, i) => {
    const wanted = sheet.choices[i]!;
    const kind = wanted.right ? 'the right one (+)' : wanted.common ? 'the wrong one that most people believe (common)' : 'a wrong one';
    if (c.right !== wanted.right || c.common !== wanted.common) broken(here, `choice ${i + 1} must be ${kind}: ${wanted.text}`);
    if (countWords(c.text) > LIMITS.choice) broken(here, `at most ${LIMITS.choice} words: ${c.text}`);
  });
  const who = choices.map((c) => c.who).filter((w) => w !== SHADOW);
  if (new Set(who).size !== who.length) broken(here, 'every choice needs its own figure');
}

function lintGentle(lines: Line[], verbs: string[], here: string, broken: Report) {
  for (const l of lines) if (!GENTLE_MOODS.includes(l.mood)) broken(here, `"${l.mood}" is too loud for a serious question`);
  for (const v of verbs) if (ROUGH_MOVES.includes(v)) broken(here, `"${v}" is too loud for a serious question`);
}

/** What only the whole play can show. When it is already running these are notes, not reasons to stop it. */
export function lintWhole(script: Script, sheet: Sheet): Problem[] {
  return collect((broken) => {
    const written = script.scenes.filter((s) => !AUTOMATIC.includes(s.piece));
    if (written.length !== script.header.plan.length) broken('scenes', `${written.length} scenes, the plan has ${script.header.plan.length}`);
    if (sheet.tone !== 'gentle') {
      const total = wordsIn(written);
      if (total > LIMITS.playMax) broken('scenes', `${total} words in all, at most ${LIMITS.playMax}`);
      if (total < LIMITS.playMin) broken('scenes', `only ${total} words in all, at least ${LIMITS.playMin}`);
    }
    for (const role of script.header.cast) {
      const busy = written.some((s) => s.beats.some((b) => (isLine(b) ? b.who === role.id : b.args.includes(role.id))));
      if (!busy) broken('cast', `${role.id} has nothing to do`);
    }
  });
}

/** All rules at once. An empty list means the play may go on stage. */
export function lint(script: Script, sheet: Sheet): Problem[] {
  const written = script.scenes.filter((s) => !AUTOMATIC.includes(s.piece));
  return [
    ...lintOpening(script.header, sheet),
    ...written.flatMap((s, i) => lintScene(s, written.slice(0, i), script.header, sheet)),
    ...lintWhole(script, sheet),
  ];
}

/** All lines of the play in order. */
export const allLines = (script: Script): { scene: number; beat: number; line: Line }[] =>
  script.scenes.flatMap((s) => s.beats.flatMap((b, beat) => (isLine(b) ? [{ scene: s.n, beat, line: b }] : [])));

export const isNarrator = (line: Line): boolean => line.who === NARRATOR;
