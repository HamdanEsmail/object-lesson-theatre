import { lintScene, placeOfBigMoment } from '../../shared/lint';
import { type Problem, isLine, lineSeconds, readScene } from '../../shared/script';
import type { Beat, Clip, Header, Paper, PinnedFact, Scene, Sheet } from '../../shared/types';
import { NARRATOR, type Voice } from '../../shared/words';
import type { Verdict } from '../../writer';

/** Everything about one scene that can be decided without the network. */

/** These problems make a scene a little clumsy, not wrong. Leaving the scene out would be worse. */
const CLUMSY = /^(too long \(|\d+ words, at most|inside needs at least two moves|truth needs stamp=)/;
export const stops = (problems: Problem[]): Problem[] => problems.filter((p) => p.level === 'broken' && !CLUMSY.test(p.say));

export interface Judged {
  scene: Scene | null;
  problems: Problem[];
}

/** What the checker answered, applied: the scene as it may be played, or null with the reasons. */
export function judge(scene: Scene, verdict: Verdict, found: Problem[], before: Scene[], header: Header, sheet: Sheet): Judged {
  if (verdict.fine) {
    const bad = stops(found);
    return bad.length ? { scene: null, problems: bad } : { scene, problems: found };
  }
  const anew = readScene(header, scene.n, verdict.text);
  if (!anew.scene || anew.scene.piece !== scene.piece) return { scene: null, problems: [{ level: 'broken', where: `scene ${scene.n}`, say: 'the rewritten scene is another one' }] };
  const problems = [...anew.problems.filter((p) => p.level === 'broken'), ...lintScene(anew.scene, before, header, sheet)];
  return { scene: stops(problems).length ? null : anew.scene, problems };
}

/** Without these there is no play: the vote, the answer that is seen, the answer that is said. */
export function isVital(scene: Scene, header: Header, sheet: Sheet): boolean {
  if (scene.piece === 'truth' || scene.piece === 'guess') return true;
  return sheet.tone === 'gentle' ? scene.piece === 'inside' : scene.piece === placeOfBigMoment(header.plan);
}

const wordsOf = (beat: Beat): string[] => (isLine(beat) ? [beat.who, beat.to ?? ''] : beat.args);

/** Ids of the papers that can be seen in a scene. The bodies of the cast are on the star cards at the latest. */
export function papersIn(scene: Scene, header: Header): string[] {
  const bodyOf = (id: string) => header.cast.find((r) => r.id === id)?.body ?? '';
  const ids = scene.piece === 'title' ? header.set.props : scene.piece === 'stars' ? header.cast.map((r) => r.id) : [
    ...scene.beats.flatMap(wordsOf), ...Object.values(scene.opts), ...(scene.choices ?? []).map((c) => c.who),
  ];
  const names = ids.flatMap((id) => [id, bodyOf(id).replace(/^paper:/, '')]);
  return header.papers.filter((p) => names.includes(p.id)).map((p) => p.id);
}

/** Papers without a ready picture. */
export const toDraw = (header: Header): Paper[] => header.papers.filter((p) => !p.art);

/** When the illustrator fails: a plain card. Its name tag says what it is. */
export const BLANK =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect x="34" y="24" width="132" height="152" rx="16" fill="#f3e3c3"/><rect x="48" y="40" width="104" height="120" rx="10" fill="#e3b464"/></svg>';

export function pinsIn(scene: Scene, sheet: Sheet): PinnedFact[] {
  const named = scene.beats.flatMap((b) => (!isLine(b) && b.verb === 'pin' ? b.args : []));
  return sheet.facts.filter((f) => named.includes(f.id)).map((f) => ({ fact: f.id, quote: f.quote, site: sheet.sources[f.source]?.site ?? '' }));
}

/** Who has to say what. */
export function linesOf(scene: Scene, header: Header, narrator: Voice): { beat: number; text: string; voice: Voice }[] {
  return scene.beats.flatMap((b, beat) => {
    if (!isLine(b)) return [];
    const voice = b.who === NARRATOR ? narrator : (header.cast.find((r) => r.id === b.who)?.voice ?? narrator);
    return [{ beat, text: speakable(b.text), voice }];
  });
}
/** Capitals are for the captions. A voice might spell out a long word written in them. */
const speakable = (text: string) => text.replace(/\b[A-Z]{5,}\b/g, (word) => word.toLowerCase());

const MOVE = 1.2;
/** About how long a scene plays, so that we know when the audience will be waiting. */
export const secondsOf = (scene: Scene, clips: Pick<Clip, 'beat' | 'seconds'>[]): number =>
  scene.beats.reduce((sum, b, i) => sum + (isLine(b) ? (clips.find((c) => c.beat === i)?.seconds ?? lineSeconds(b.text)) : MOVE), 1);
