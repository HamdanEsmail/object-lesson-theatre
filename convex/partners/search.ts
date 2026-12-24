import type { Found, RawPage, Search } from '../../writer';
import { within } from '../lib/time';

/** Somebody who finds addresses in the web and reads pages. */
export interface Librarian {
  name: 'Firecrawl' | 'TinyFish';
  find(wish: Search, signal: AbortSignal): Promise<Found[]>;
  /** null: nothing to read there. */
  read(url: string, signal: AbortSignal): Promise<RawPage | null>;
}

/** What decides which pages are read, and when we have read enough. Both know nothing about who does it. */
export interface Reader {
  /** `early`: other searches are still under way, so only what is worth reading in any case. */
  choose(found: Found[], early: boolean): string[];
  enough(pages: RawPage[]): boolean;
}

export class Refused extends Error {
  constructor(who: string, readonly status: number) {
    super(`${who} says ${status}`);
  }
}

/** Credits are few, and more than five pages do not make an answer better. */
const MOST_PAGES = 5;
/** Finding takes one to nine seconds. A page of a museum is there in one or two, a small one may take thirteen. */
export const PATIENCE = { find: 12_000, all: 16_000 };

/** Searches in several places at once, reads the best pages as soon as they are known, and stops when it is enough. */
export async function search(who: Librarian, wishes: Search[], { choose, enough }: Reader): Promise<RawPage[]> {
  const lists: Found[][] = wishes.map(() => []), asked = new Set<string>(), pages: RawPage[] = [], failures: unknown[] = [];
  const stop = new AbortController();
  let searching = wishes.length, reading = 0, useless = 0, tooMany = false;
  await new Promise<void>((done) => {
    const clock = setTimeout(over, PATIENCE.all);
    function over() {
      clearTimeout(clock);
      stop.abort();
      done();
    }
    function look() {
      if (stop.signal.aborted) return;
      if (enough(pages)) return over();
      const next = choose(inTurn(lists), searching > 0).filter((url) => !asked.has(url)).slice(0, tooMany ? 0 : MOST_PAGES + Math.min(useless, 3) - asked.size);
      for (const url of next) {
        asked.add(url);
        reading++;
        who.read(url, stop.signal).then((page) => (page ? pages.push({ ...page, by: who.name }) : useless++), (error) => {
          if (error instanceof Refused && error.status === 429) tooMany = true;
          else useless++;
        }).finally(() => (reading--, look()));
      }
      if (!searching && !reading) over();
    }
    wishes.forEach((wish, i) => {
      within(PATIENCE.find, who.name, (signal) => who.find(wish, signal))
        .then((found) => (lists[i] = found), (error) => failures.push(error))
        .finally(() => (searching--, look()));
    });
  });
  if (failures.length === wishes.length) throw failures[0];
  return pages;
}

/** The first of every list, then the second of every list. */
const inTurn = (lists: Found[][]): Found[] => {
  const longest = Math.max(...lists.map((l) => l.length));
  const all = Array.from({ length: longest }, (_, i) => lists.flatMap((l) => l[i] ?? [])).flat();
  return all.filter((f, i) => all.findIndex((g) => g.url === f.url) === i);
};

export const words = (x: unknown): string | null => (typeof x === 'string' ? x : null);
