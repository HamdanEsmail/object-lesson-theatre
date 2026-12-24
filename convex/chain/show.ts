import { v } from 'convex/values';
import {
  type Gate, type Page, type RawPage, bothHalves, checkQuotes, enoughPages, gateAsk, grumbleAsk, isGap, isSolid, pickPages, searchesFor, sheetAsk,
  shuffleChoices,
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

      const { sheet, read } = await answer(log, crew, gate, gentle);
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

/** Reads pages and writes the answer sheet. When it is not solid it reads wider, once. No sheet: nothing to trust among the pages that were `read`. */
async function answer(log: Log, crew: Crew, gate: Gate, gentle: boolean): Promise<{ sheet: Sheet | null; read: number }> {
  const raw: RawPage[] = [];
  // A page about dementia does not say "Grandpa": the words of the searches know it too.
  let about = [gate.question, ...gate.search].join(' '), times = 0;
  const read = async (wider: boolean, lacks = ''): Promise<Page[]> => {
    about = `${about} ${lacks}`;
    const label = lacks ? `Still missing, so looking up: ${lacks}` : wider ? 'Looking further afield' : 'Reading what museums and universities say';
    const found = await log.run(
      { key: `search${times++ ? `-${times}` : ''}`, label, partner: 'Firecrawl' },
      async () => ({ value: await crew.search(searchesFor(gate, wider, lacks), about, raw.map((r) => r.url)), micros: 0 }),
      (pages) => placesOf(pickPages(pages, about)),
    );
    raw.push(...found);
    return pickPages(raw, about);
  };
  let wide = false;
  let pages = await read(false).catch((error) => (report(error, 'search'), []));
  if (!enoughPages(pages)) {
    wide = true;
    pages = await read(true).catch((error) => (report(error, 'search'), pages));
  }
  // Twice for a sheet that stands on too little. A third time only when it is known what is still missing: that is asked quickly.
  for (let round = 1; round <= 3 && pages.length; round++) {
    const label = round === 1 ? 'Writing the answer, with proof for every sentence' : 'Checking every sentence again';
    const sheet = await log.run(
      { key: round === 1 ? 'sheet' : `sheet-${round}`, label, partner: 'Claude', reserve: expected('sheet') },
      () => crew.ask(sheetAsk(gate.question, pages, gentle)),
    );
    const checked = isGap(sheet) ? null : checkQuotes(sheet, pages).sheet;
    if (checked && isSolid(checked)) return { sheet: checked, read: raw.length };
    // A question has two halves sometimes, and the first pages knew only one of them.
    if (isGap(sheet)) {
      if (round === 3 || (round === 2 && !sheet.lacks)) break;
      pages = await read(true, sheet.lacks).then((more) => bothHalves(pages, more, sheet.helps), () => pages);
    } else if (round === 2) break;
    else if (!wide) pages = await read(true).catch(() => pages);
  }
  return { sheet: null, read: raw.length };
}

const placesOf = (pages: Page[]) => pages.map((p) => p.site).join(', ') || undefined;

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
