import breakfast from '../../public/tables/breakfast/table.json';
import { bathScript, bathSheet } from '../../shared/examples/bath';
import { onionScript, onionSheet } from '../../shared/examples/onion';
import type { FilmKind, Sheet } from '../../shared/types';
import type { Ask, Gate, RawPage, Search } from '../../writer';
import type { Call } from '../lib/calls';
import { sleep } from '../lib/time';
import type { CutJob, CutResult } from '../workshops';
import type { Crew } from './index';

/**
 * Invented partners. Every photo is the breakfast table, every question gets the model play of the chosen film, nobody
 * speaks and nothing costs anything. The waiting times are about a quarter of the real ones; FAKE_PACE=0 takes them out.
 */

/** Seconds. */
const TAKES: Record<string, number> = { look: 1.2, cut: 1.8, gate: 0.4, grumble: 0.8, search: 1.2, sheet: 2, check: 0.8, draw: 0.8 };
const LINE = 0.09; // the writer needs that long for one line
const pace = () => Number(process.env.FAKE_PACE ?? 1) * 1000;
const take = (what: string) => sleep((TAKES[what] ?? 0.5) * pace());

/** Tests put their own answers here: by the name of an ask, or for `search`, `cut` and `speak`. */
export const instead: Record<string, ((input: never) => unknown) | undefined> = {};

export function fakeCrew(kind: FilmKind): Crew {
  const sheet = kind === 'soap' ? onionSheet : bathSheet;
  const answers: Record<string, (ask: Ask<unknown>) => unknown> = {
    look: () => ({ problem: null, place: 'a breakfast table in a café', things: breakfast.things.map(({ outline: _o, colour: _c, quality: _q, ...t }) => t) }),
    gate: (ask): Gate => {
      const question = /<question>\n([\s\S]*?)\n<\/question>/.exec(wordsOf(ask))?.[1] ?? sheet.question;
      return { verdict: 'ok', why: null, question, search: [question, question], say: null };
    },
    grumble: () => [
      { thing: 't1', mood: 'tired', text: 'A question? Before my second tea bag?' },
      { thing: 't6', mood: 'proud', text: 'I was folded for something better than this.' },
      { thing: 't5', mood: 'grumpy', text: 'Hm.' },
      { thing: 't7', mood: 'sly', text: 'Can I play somebody who slips away?' },
      { thing: 't8', mood: 'happy', text: 'I have eighteen costumes. All of them sugar.' },
    ],
    sheet: () => structuredClone(sheet),
    check: () => ({ fine: true }),
    glance: () => new Map(),
    draw: () => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect x="30" y="40" width="140" height="120" rx="24" fill="#e8b04a"/><circle cx="100" cy="100" r="34" fill="#c4622d"/></svg>',
  };
  return {
    async ask<T>(ask: Ask<T>) {
      const from = Date.now();
      await take(ask.name);
      const answer = (instead[ask.name] ?? answers[ask.name]!) as (ask: Ask<unknown>) => unknown;
      return { value: (await answer(ask as Ask<unknown>)) as T, micros: 0, calls: [callOf(ask, from)] };
    },
    async stream(ask, onText, stop) {
      const from = Date.now();
      const model = kind === 'soap' ? onionScript : bathScript;
      const text = inOrderOf(wordsOf(ask), (instead.script?.(ask as never) as string | undefined) ?? model);
      const whole = !text.includes(CUT_OFF);
      await sleep(1.5 * pace());
      let written = '';
      for (const line of text.split(CUT_OFF)[0]!.split(/(?<=\n)/)) {
        if (stop.aborted) break;
        written += line;
        onText(line);
        await sleep(LINE * pace());
      }
      return { value: { text: written, whole }, micros: 0, calls: [callOf(ask, from)] };
    },
    async articles(titles: string[]): Promise<RawPage[]> {
      await take('search');
      return ((await instead.articles?.(titles as never)) as RawPage[] | undefined) ?? pagesOf(sheet, titles.join(', '));
    },
    async search([wish]: Search[]): Promise<RawPage[]> {
      await take('search');
      return ((await instead.search?.(wish as never)) as RawPage[] | undefined) ?? pagesOf(sheet, wish!.query);
    },
    async speak(text, voice) {
      return ((await instead.speak?.({ text, voice } as never)) as { mp3: ArrayBuffer; seconds: number } | undefined) ?? null;
    },
    hear: async () => sheet.question,
    async cut(job: Promise<CutJob>): Promise<CutResult> {
      const { things } = await job;
      await take('cut');
      if (instead.cut) return (await instead.cut({ things } as never)) as CutResult;
      return { things: things.flatMap(({ id }) => breakfast.things.filter((t) => t.id === id)), empty: '' };
    },
  };
}

/** A play with this mark in it stops there, as if the connection had broken. */
export const CUT_OFF = '%%%';

const callOf = ({ model, effort, maxTokens }: Ask<unknown>, from: number): Call => ({ model, effort, most: maxTokens, from, to: Date.now(), stop: 'end_turn' });

const wordsOf = (ask: Ask<unknown>) => ask.user.map((part) => (part.type === 'text' ? part.text : '')).join('\n');

/** Pages on which every quote of the sheet can be found, so that the real check of the quotes has something to do. */
export const pagesOf = (sheet: Sheet, question: string): RawPage[] =>
  sheet.sources.map((source, i) => {
    const quotes = sheet.facts.filter((f) => f.source === i).map((f) => `${question} In the study it says because ${f.quote} and so on.`);
    const filler = Array.from({ length: 6 }, (_, k) => `Paragraph ${k + 1} of the page about ${question} It explains slowly and carefully why researchers think so, and what they tried.`);
    return { url: source.url, title: source.title, markdown: [...quotes, ...filler].join('\n\n') };
  });

/** The choices were shuffled for this show; a real writer follows the order of the sheet, so the model play has to as well. */
export function inOrderOf(asked: string, play: string): string {
  const kindOf = (line: string) => (line.startsWith('+') ? 'right' : line.includes('(common)') ? 'common' : 'wrong');
  const isChoice = (line: string) => /^[-+] /.test(line);
  const wanted = (/The vote: .*\n((?:[-+] .*\n?){3})/.exec(asked)?.[1] ?? '').split('\n').filter(isChoice).map(kindOf);
  const lines = play.split('\n');
  const at = lines.flatMap((line, i) => (isChoice(line) ? [i] : []));
  if (wanted.length !== 3 || at.length !== 3) return play;
  const own = at.map((i) => lines[i]!);
  at.forEach((i, k) => (lines[i] = own.find((line) => kindOf(line) === wanted[k]) ?? lines[i]!));
  return lines.join('\n');
}
