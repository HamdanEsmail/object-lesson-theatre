import { type Ask, type Found, type RawPage, type Search, enoughPages, pickPages, plentyOfPages, whatToRead } from '../../writer';
import type { FilmKind } from '../../shared/types';
import type { Voice } from '../../shared/words';
import type { ActionCtx } from '../_generated/server';
import { report } from '../lib/report';
import type { Paid } from '../lib/steps';
import { SECOND, sleep } from '../lib/time';
import { type CutJob, type CutResult, cutOut } from '../workshops';
import { askClaude, streamClaude } from './claude';
import { fakeCrew } from './fake';
import { firecrawl } from './firecrawl';
import { type Librarian, search } from './search';
import { hasTinyfish, tinyfish } from './tinyfish';
import { type Spoken, hear, speak } from './voices';
import { articles, encyclopedia } from './wikipedia';

/** Everybody outside of this house whom a show needs. */
export interface Crew {
  ask<T>(ask: Ask<T>): Promise<Paid<T>>;
  /** `whole` is false when the text stops in the middle. */
  stream(ask: Ask<string>, onText: (text: string) => void, stop: AbortSignal): Promise<Paid<{ text: string; whole: boolean }>>;
  /**
   * Finds pages about the question and reads the best of them. `about`: the words by which one knows a page that helps. `had`:
   * addresses that were read before. `piece`: only for a piece of the answer, so two good pages will do. The encyclopedia is not
   * searched for it: for "why does jam not wobble" it brought Maria Callas, whose voice wobbled.
   */
  search(wishes: Search[], about: string, had: string[], piece?: boolean): Promise<RawPage[]>;
  /** Articles of the encyclopedia by their titles. Costs nothing and takes a second. */
  articles(titles: string[]): Promise<RawPage[]>;
  /** null: nobody speaks, the line is a caption. After `until` it would come too late. */
  speak(text: string, voice: Voice, until: number): Promise<Spoken | null>;
  hear(audio: ArrayBuffer, type: string): Promise<string>;
  cut(job: Promise<CutJob>): Promise<CutResult>;
}

/** So long Firecrawl has the web for itself. When it answers from its memory it is through by then. */
const HEAD_START = 4 * SECOND;

export const isFake = () => process.env.PARTNERS === 'fake';

/** With PARTNERS=fake the whole app works without a key: that is how it is built and tested. */
export function crewFor(ctx: ActionCtx, kind: FilmKind = 'detective'): Crew {
  if (isFake()) return fakeCrew(kind);
  return {
    ask: askClaude, stream: streamClaude, articles, speak, hear, cut: (job) => cutOut(ctx, job),
    search: async (wishes, about, had, piece = false) => {
      const reader = { choose: (found: Found[], early: boolean) => whatToRead(found.filter((f) => !had.includes(f.url)), about, early), enough: (pages: RawPage[]) => (piece ? enoughPages : plentyOfPages)(pickPages(pages, about)) };
      const enough = (pages: RawPage[]) => enoughPages(pickPages(pages, about));
      const ask = (who: Librarian) => search(who, wishes, reader).catch((error): RawPage[] => (report(error, `search with ${who.name}`), []));
      const main = ask(firecrawl), soon = hasTinyfish() ? await Promise.race([main, sleep(HEAD_START)]) : await main;
      let pages = soon ?? [];
      if (!enough(pages) && hasTinyfish()) {
        const reserve = ask(tinyfish);
        // A slow Firecrawl goes on looking, and whoever has enough first decides how long the family waits.
        const good = (from: Promise<RawPage[]>) => from.then((found) => (enough(found) ? found : Promise.reject(new Error('not enough'))));
        pages = await Promise.any([good(main), good(reserve)]).catch(async () => (await Promise.all([main, reserve])).flat());
      }
      if (!piece && !enough(pages)) pages = [...pages, ...(await encyclopedia(wishes.map((w) => w.query)).catch((error): RawPage[] => (report(error, 'encyclopedia'), [])))];
      return pages;
    },
  };
}
