import type { Problem } from '../shared/script';
import type { Sheet, SheetChoice, Thing } from '../shared/types';
import { COLOURS, type FilmKind } from '../shared/words';
import { type Ask, type Effort, WriterError, quoteIn, text } from './ask';
import { handbook, sparks, stranger } from './handbook';

export interface ScriptWish {
  sheet: Sheet;
  things: Pick<Thing, 'id' | 'name' | 'look' | 'material' | 'box' | 'cm' | 'quality' | 'alone'>[];
  kind: FilmKind;
  /** Where the photo was taken, as the look at it says: "a messy desk at night". */
  place?: string;
  /** Any number that belongs to this show; it picks the two sparks and the part of the stranger. */
  seed: number;
  /** Titles and names from the last films, so that the next one sounds different. */
  used?: string[];
  effort?: Effort;
  /** Another film of this kind was made within the hour, so more will follow. */
  often?: boolean;
  /** The first try and what was wrong with it. */
  again?: { text: string; problems: Problem[] };
}

/** The play. Its answer is read while it is still being written, so `read` only hands the text through. */
export function scriptAsk({ sheet, things, kind, place, seed, used = [], effort = 'low', often = false, again }: ScriptWish): Ask<string> {
  const user = [text(theSheet(sheet)), text(theTable(things, place)), text(theTask(sheet, kind, seed, used))];
  if (again) {
    user.push(
      text(`${quoteIn('first-version', again.text)}\n\nThis first version cannot be played as it is:\n${problemList(again.problems)}\n\nKeep what is good in it, repair this, and write the whole play again from TITLE on.`),
    );
  }
  return {
    name: 'script',
    model: 'claude-opus-5-6',
    effort,
    maxTokens: 16_000,
    system: handbook(kind, sheet.tone),
    // The handbook is long. Keeping it for an hour costs as much as reading it twice: too much for a single visitor.
    ...(often && { often: '1h' as const }),
    user,
    read: (answer) => {
      const start = answer.search(/^[ *#`]*TITLE\s*:/m);
      if (start < 0) throw new WriterError('script', 'there is no play in the answer');
      return answer.slice(start);
    },
  };
}

export const problemList = (problems: Problem[]): string => problems.map((p) => `- ${p.where}: ${p.say}`).join('\n');

export const choiceLine = (c: SheetChoice): string => `${c.right ? '+' : '-'} ${c.text}${c.common ? ' (common)' : ''} [${c.why}]`;

export function theSheet(sheet: Sheet, quotes = false): string {
  const facts = sheet.facts.map((f) => `${f.id} (${f.kind}): ${f.say}${quotes ? `\n   the source, word for word: "${f.quote}"` : ''}`);
  const parts = [
    `The question: ${sheet.question}`,
    `The answer: ${sheet.answer}`,
    `The mechanism, in this order: ${sheet.chain.map((id) => [id, sheet.facts.find((f) => f.id === id)?.simply].filter(Boolean).join(' ')).join(', then ')}`,
    `The facts:\n${facts.join('\n')}`,
    `The picture that is the answer: ${sheet.picture}`,
  ];
  if (sheet.choices.length) {
    parts.push(
      `The vote: ${sheet.ask}\n${sheet.choices.map(choiceLine).join('\n')}`,
      `Secret until the vote is over: ${sheet.secret.join(', ')}`,
    );
  }
  if (sheet.doubt) parts.push(`Still argued about, or made simpler: ${sheet.doubt.text}${sheet.doubt.fact ? ` {${sheet.doubt.fact}}` : ''}`);
  parts.push(sheet.tryIt ? `The experiment for TRY: ${sheet.tryIt}` : 'There is no experiment, so leave TRY out.');
  return `# The answer sheet\n\n${parts.join('\n\n')}`;
}

/** Below this share of the photo a cut-out is a blur when it fills the stage. */
const SMALL = 0.13;
const LEADS = 3;

function theTable(things: ScriptWish['things'], place = ''): string {
  const size = (t: ScriptWish['things'][number]) => Math.max(t.box.w, t.box.h);
  const mistaken = (t: ScriptWish['things'][number]) => !!t.alone && !sameName(t.name, t.alone);
  const worth = (t: ScriptWish['things'][number]) => t.quality * Math.min(1, size(t) / 0.3) * (mistaken(t) ? 0.4 : 1);
  const all = [...things].sort((a, b) => worth(b) - worth(a));
  // On a table full of small things somebody still has to play the big parts.
  const good = all.filter((t) => size(t) >= SMALL && !mistaken(t)), leads = good.length >= LEADS ? good : all.slice(0, LEADS);
  const line = (t: ScriptWish['things'][number]) =>
    `${t.id} = ${t.name}: ${t.look} (${t.material}, about ${Math.round(t.cm)} cm)${mistaken(t) ? `. Alone on the stage a stranger sees: ${t.alone}` : ''}`;
  const rest = all.filter((t) => !leads.includes(t));
  const list = [...leads.map(line), ...(rest.length ? ['Only for a small part or none, because they are tiny in the photo and blurred on the stage, or nobody knows them:', ...rest.map(line)] : [])];
  return `# On the table, the best cut-outs first\n\n${things.some(mistaken) ? 'Somebody who has never seen the photo has looked at the cut-outs. Whoever is taken for something quite different gets a small part or none: the audience would not know who that is.\n\n' : ''}${quoteIn('things', [...list, ...(place ? [`Where: ${place}`] : [])].join('\n'))}`;
}

/** Words that say how something looks and not what it is. */
const LOOKS = new Set<string>([...COLOURS, 'black', 'silver', 'dark', 'big', 'small', 'little', 'tall', 'long', 'round', 'old']);
/** "computer mouse" and "mouse": whoever sees it knows who that is. */
function sameName(name: string, alone: string): boolean {
  const nouns = (words: string) => words.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2 && !LOOKS.has(w)).map((w) => w.replace(/s$/, ''));
  const seen = new Set(nouns(alone));
  return nouns(name).some((w) => seen.has(w));
}

function theTask(sheet: Sheet, kind: FilmKind, seed: number, used: string[]): string {
  if (sheet.tone === 'gentle') return 'Write the quiet play now, from TITLE on.';
  const [one, two] = sparks(seed);
  // Said again at the very end: a slip in the header costs a whole second play while the family waits.
  const mum = sheet.secret.length ? `Nowhere in the header and in no scene before the vote, whatever the pun: ${sheet.secret.join(', ')}.\n\n` : '';
  return `# The film\n\nA ${kind === 'soap' ? 'soap opera: too much love, too much thunder, dead serious about it' : 'detective case: rain, suspicion and very dry remarks'}.

Two ideas from the script department. Take one if it fits the mechanism as if made for it, otherwise forget them:
- ${one}
- ${two}

${stranger(seed)}

${used.length ? `Titles and names of the last films, so take others: ${used.join(', ')}.\n\n` : ''}${mum}The curtain is waiting. Thinking makes the family wait and is only worth it for the story as a whole, never for single scenes or lines: settle who plays what, the big moment and the turn, then answer directly. Your answer begins with TITLE.`;
}
