import { v } from 'convex/values';
import {
  type Gap, type Gate, type Page, type RawPage, type Search, bothHalves, checkQuotes, enoughPages, everywhere, gateAsk, grumbleAsk, inTurn, isGap, isSolid, pickPages,
  searchesFor, sheetAsk, shuffleChoices,
} from '../../writer';
import type { Sheet } from '../../shared/types';
import { internal } from '../_generated/api';
import { internalAction } from '../_generated/server';
import { expected } from '../lib/money';
import { messageOf, posted, report } from '../lib/report';
import { Closed, Log } from '../lib/steps';
import { type Crew, crewFor } from '../partners';

const NO_SOURCES = 'I read what I could find and did not trust it enough for a play. Try to ask it in another way.';
const NO_ANSWER = 'The library does not answer right now. Please ask again in a minute.';
const CLOSED = 'The money for new shows is used up. The recorded shows still play.';
const LOST = 'Something went wrong behind the curtain. Please ask again.';

/** From the question to the answer sheet. The photo is not needed for that. */
export const prepare = internalAction({
  args: { show: v.id('shows') },
  handler: async (ctx, { show }): Promise<void> => {
    const row = await ctx.runQuery(internal.shows.row, { show });
    if (!row) return;
    const log = new Log(ctx, { show });
    const crew = crewFor(ctx, row.kind);
    try {
      const gate = await log.run({ key: 'gate', label: 'Listening to the question', partner: 'Claude', reserve: expected('gate') }, () => crew.ask(gateAsk(row.asked)));
      if (gate.verdict === 'no') {
        return void (await ctx.runMutation(internal.shows.giveUp, { show, kind: gate.why ?? 'nonsense', say: gate.say ?? LOST, why: 'refused', refused: true }));
      }
      const gentle = gate.verdict === 'quiet';
      await ctx.runMutation(internal.shows.passGate, { show, question: gate.question, gentle, hint: gentle ? gate.say : null });

      const note = (what: string, text: string) => ctx.runMutation(internal.shows.saveDraft, { show, drafts: [{ what, text }] });
      const { sheet, read } = await answer(log, crew, gate, gentle, note);
      if (!sheet) return void (await ctx.runMutation(internal.shows.giveUp, { show, kind: 'no-sources', say: read ? NO_SOURCES : NO_ANSWER, why: read ? 'no good sources' : 'no pages at all' }));
      await ctx.runMutation(internal.shows.answered, { show, sheet: shuffleChoices(sheet, row.seed) });
    } catch (error) {
      report(error, 'preparing a show');
      const closed = error instanceof Closed;
      await ctx.runMutation(internal.shows.giveUp, { show, kind: closed ? 'closed' : 'error', say: closed ? CLOSED : LOST, why: messageOf(error) });
    } finally {
      await posted();
    }
  },
});

/**
 * Reads pages and writes the answer sheet. When a piece is missing the encyclopedia is asked first: it answers in a second, and
 * the writer of the sheet knows what its articles are called. Only then the whole web is searched again.
 * No sheet: nothing to trust among the pages that were `read`.
 */
export async function answer(log: Pick<Log, 'run'>, crew: Crew, gate: Gate, gentle: boolean, note: (what: string, text: string) => Promise<unknown>): Promise<{ sheet: Sheet | null; read: number }> {
  const raw: RawPage[] = [];
  let times = 0;
  // A page about dementia does not say "Grandpa": the words of the searches know it too.
  const whole = [gate.question, ...gate.search].join(' ');
  /** Searches for one thing, or for several side by side: `about` is how one knows a page that helps with it. */
  const read = async (label: string, wishes: { search: Search[]; about: string; piece?: true }[]): Promise<Page[]> => {
    const picked = (found: RawPage[][]) => inTurn(found.map((pages, i) => pickPages(pages, wishes[i]!.about)));
    const found = await log.run(
      { key: `search${times++ ? `-${times}` : ''}`, label, partner: 'Firecrawl' },
      async () => ({ value: await Promise.all(wishes.map(({ search, about, piece }) => crew.search(search, about, raw.map((r) => r.url), piece))), micros: 0 }),
      (found) => {
        const good = picked(found);
        return good.length ? broughtBy(found.flat(), good) : { lost: 'no page that can be trusted' };
      },
    );
    raw.push(...found.flat());
    return picked(found);
  };
  const pieceOf = (what: string) => ({ search: everywhere(what), about: `${gate.question} ${what}`, piece: true as const });
  const readFirst = () =>
    read('Reading what good sources say', gate.halves ? gate.halves.map(pieceOf) : [{ search: searchesFor(gate, false), about: whole }]);
  const readWider = async (): Promise<Page[]> => {
    await read('Looking further afield', [{ search: searchesFor(gate, true), about: whole }]);
    return pickPages(raw, whole);
  };
  // What is missing stays among us: this is read before the vote. From here on only the missing piece counts: measured by the
  // whole question, the pages that explain it look worse than those that did not help.
  const readOn = (lacks: string) => read('One piece is still missing, so reading on', [pieceOf(lacks)]);
  const lookUp = async (titles: string[], lacks: string): Promise<Page[]> => {
    const found = await log.run(
      { key: `search-${++times}`, label: 'One piece is still missing, so asking the encyclopedia', partner: 'Wikipedia' },
      async () => ({ value: await crew.articles(titles), micros: 0 }),
      (pages) => (pages.length ? { note: 'Wikipedia' } : { lost: 'no such article' }),
    );
    raw.push(...found);
    return pickPages(found, [lacks || whole, ...titles].join(' '));
  };
  let wide = false, looked = false;
  let pages = await readFirst().catch((error) => (report(error, 'search'), []));
  if (!enoughPages(pages)) {
    wide = true;
    pages = await readWider().catch((error) => (report(error, 'search'), pages));
  }
  // Twice for a sheet that stands on too little. A third time only when it is known what is still missing: that is asked quickly.
  for (let round = 1; round <= 3 && pages.length; round++) {
    const label = round === 1 ? 'Writing the answer, with proof for every sentence' : 'Checking every sentence again';
    const sheet = await log.run(
      { key: round === 1 ? 'sheet' : `sheet-${round}`, label, partner: 'Claude', reserve: expected('sheet') },
      () => crew.ask(sheetAsk(gate.question, pages, gentle, round === 3 && !!gate.halves)),
      (sheet) => (isGap(sheet) ? { lost: 'a piece of the answer is missing' } : !proven(sheet, pages) ? { lost: 'too few sentences with a true quote' } : sheet.half ? { spared: 'only one half of the question is answered' } : {}),
    );
    const checked = isGap(sheet) ? null : proven(sheet, pages);
    if (checked) return { sheet: checked, read: raw.length };
    await note(`sheet ${round}, of no use`, whyNot(sheet, pages));
    // A question has two halves sometimes, and the first pages knew only one of them.
    if (isGap(sheet)) {
      if (round === 3 || (round === 2 && !sheet.lacks)) break;
      const { lacks, helps, articles } = sheet, known: Page[] = pages;
      const named: Page[] = articles && !looked ? await lookUp(articles, lacks).catch((error): Page[] => (report(error, 'encyclopedia'), [])) : [];
      looked ||= named.length > 0;
      const more = named.length ? named : await (lacks ? readOn(lacks) : readWider()).catch((): Page[] => []);
      pages = more.length ? bothHalves(known, more, helps) : known;
    } else if (round === 2) break;
    else if (!wide) pages = await readWider().catch(() => pages);
  }
  return { sheet: null, read: raw.length };
}

/** For the builder: what was in hand, and what the writer of the sheet has missed. */
const whyNot = (sheet: Sheet | Gap, pages: Page[]): string =>
  [
    ...(isGap(sheet) ? [`missing: ${sheet.lacks}`, `articles: ${sheet.articles?.join(', ') ?? 'none'}`, `pages that help: ${sheet.helps?.join(', ') || 'none'}`] : [`quotes that are on no page: ${checkQuotes(sheet, pages).lost.length} of ${sheet.facts.length}`]),
    '', ...pages.map((p) => `- ${p.url}, ${p.text.length} letters${p.aside ? ', beside the point' : ''}`),
  ].join('\n');

/** What is left of a sheet when every quote has been looked for on its page. null: that is too little for a film. */
function proven(sheet: Sheet, pages: Page[]): Sheet | null {
  const { sheet: left } = checkQuotes(sheet, pages);
  return isSolid(left) ? left : null;
}

/** The places, and who read most of them: Firecrawl has two stand-ins. */
export function broughtBy(raw: RawPage[], pages: Page[]): { note?: string; partner?: NonNullable<RawPage['by']> } {
  if (!pages.length) return {};
  const by = pages.flatMap((p) => raw.find((r) => r.url === p.url)?.by ?? []), count = (who: RawPage['by']) => by.filter((b) => b === who).length;
  const [most] = [...new Set(by)].sort((a, b) => count(b) - count(a));
  return { note: pages.map((p) => p.site).join(', '), ...(most && { partner: most }) };
}

/** Remarks for the dressing room. If nobody says anything the show goes on. */
export const grumble = internalAction({
  args: { show: v.id('shows') },
  handler: async (ctx, { show }): Promise<void> => {
    const table = await ctx.runQuery(internal.shows.table, { show });
    if (!table?.things.length) return;
    try {
      const grumbles = await new Log(ctx, { show }).run(
        { key: 'grumble', label: 'Waking everybody up', partner: 'Claude', reserve: expected('grumble') },
        () => crewFor(ctx, table.kind).ask(grumbleAsk(table.question, table.things, table.kind)),
      );
      await ctx.runMutation(internal.shows.grumbled, { show, grumbles });
    } catch (error) {
      report(error, 'grumbling');
    } finally {
      await posted();
    }
  },
});
