import type { Mood, ShowView, Thing } from '@shared/types';

export interface Remark {
  thing: string;
  text: string;
  mood: Mood;
}

/** What things say in a dressing room when the writer has not given them anything yet. Everybody could say each of them. */
const SMALL_TALK: { mood: Mood; text: string }[] = [
  { mood: 'proud', text: 'Years on this table. Today is my day!' },
  { mood: 'crying', text: 'I can cry when I want. Look!' },
  { mood: 'puzzled', text: 'Does anybody here know the answer?' },
  { mood: 'angry', text: 'And this is my angry face.' },
  { mood: 'scared', text: 'How many people are watching?' },
  { mood: 'sly', text: 'I know the answer. I tell nobody.' },
  { mood: 'smug', text: 'I play the main part, of course.' },
  { mood: 'shocked', text: 'You mean somebody can SEE us?' },
  { mood: 'loving', text: 'Such a good question. Who asked it?' },
  { mood: 'grumpy', text: 'Who took my place on the table?' },
  { mood: 'tired', text: 'Wake me when it is my turn.' },
  { mood: 'happy', text: 'I have a line! A whole line!' },
];
const TICKLED: { mood: Mood; text: string }[] = [
  { mood: 'shocked', text: 'Hey! That tickles!' },
  { mood: 'grumpy', text: 'Do not touch the actors.' },
  { mood: 'happy', text: 'Again! Again!' },
  { mood: 'proud', text: 'You may have my autograph later.' },
];
const QUIET: { mood: Mood; text: string }[] = [
  { mood: 'calm', text: 'We will take our time with this one.' },
  { mood: 'calm', text: 'That is a good thing to ask.' },
];

/** The next remark: first what was written for this question, then small talk, which begins at `from`. Serious questions get no jokes. */
export function remarkAt(n: number, view: Pick<ShowView, 'grumbles' | 'tone' | 'kind'>, things: readonly Thing[], from = 0): Remark | null {
  const written = view.grumbles.filter((g) => things.some((t) => t.id === g.thing));
  if (n < written.length) return written[n]!;
  const i = n - written.length;
  const thing = things[(n * 3 + 1) % Math.max(1, things.length)];
  if (!thing) return null;
  if (view.tone === 'gentle') return i < QUIET.length ? { thing: thing.id, ...QUIET[i]! } : null;
  return { thing: thing.id, ...SMALL_TALK[(i + from) % SMALL_TALK.length]! };
}

export const tickled = (n: number, thing: string): Remark => ({ thing, ...TICKLED[n % TICKLED.length]! });
