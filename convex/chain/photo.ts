import { v } from 'convex/values';
import { FEWEST_THINGS, type Seen, glanceAsk, lookAsk } from '../../writer';
import { CAN_ACT, type PhotoProblem, type Thing } from '../../shared/types';
import { internal } from '../_generated/api';
import { internalAction } from '../_generated/server';
import { fromBase64, sizeOfJpeg, toBase64 } from '../lib/jpeg';
import { expected } from '../lib/money';
import { messageOf, posted, report } from '../lib/report';
import { Closed, Log } from '../lib/steps';
import { crewFor, isFake } from '../partners';
import type { CutJob, CutResult } from '../workshops';

/** The photo cannot be used, and the visitor should know why. */
class NoGood extends Error {
  constructor(readonly problem: PhotoProblem) {
    super(problem);
    this.name = 'NoGood';
  }
}
/** A play needs at least two things that can act; the rest of the cast can be cut from paper. */
const FEWEST_ACTORS = 2;
const MOST_PIXELS = 1600;

/** Claude looks for things, the workshop cuts them out. The workshop is opened while Claude is still looking. */
export const run = internalAction({
  args: { photo: v.id('photos') },
  handler: async (ctx, { photo }): Promise<void> => {
    const row = await ctx.runQuery(internal.photos.row, { photo });
    if (!row) return;
    const log = new Log(ctx, { photo });
    const crew = crewFor(ctx);
    try {
      const file = await ctx.storage.get(row.file);
      if (!file) throw new NoGood('error');
      const bytes = new Uint8Array(await file.arrayBuffer());
      const size = sizeOfJpeg(bytes);
      if (!size) throw new NoGood('not-a-photo');
      // Larger ones are scaled down on the way to Claude, and then its boxes are off. The app never sends one.
      if (Math.max(size.width, size.height) > MOST_PIXELS) throw new NoGood('error');
      const jpeg = toBase64(bytes);

      const looking = log.run(
        { key: 'look', label: 'Finding out who is on the table', partner: 'Claude', reserve: expected('look') },
        () => crew.ask(lookAsk({ jpeg, ...size })),
        (seen) => ({ note: `${seen.things.length} things` }),
      ).then((seen) => {
        if (seen.problem) throw new NoGood(seen.problem);
        return seen;
      });
      const { seen, done } = await cutting(looking, jpeg);
      const things = together(seen, done);
      if (things.filter((t) => t.quality >= CAN_ACT).length < Math.min(FEWEST_ACTORS, FEWEST_THINGS)) throw new NoGood('too-few-things');
      const empty = done.empty ? new Blob([fromBase64(done.empty)], { type: 'image/jpeg' }) : null;
      await ctx.runMutation(internal.photos.cut, {
        photo, things, place: seen.place, ...size, bytes: empty?.size ?? 0,
        ...(empty && { empty: await ctx.storage.store(empty) }), ...(isFake() && { emptyPath: '/tables/breakfast/empty.jpg' }),
      });
      if (done.row) await recognised(done.row);

      /** The show does not wait for this, and without it the writer trusts the names. */
      async function recognised(row: string) {
        const ids = seen.things.map((t) => t.id), actors = things.filter((t) => t.quality >= CAN_ACT).map((t) => ids.indexOf(t.id) + 1);
        const plan = { key: 'glance', label: 'Checking who is recognised on a stage', partner: 'Claude', reserve: expected('glance') } as const;
        const taken = await log.run(plan, () => crew.ask(glanceAsk(row, actors)), (found) => ({ note: `${found.size} looked at` })).catch((error: unknown) => report(error, 'glance'));
        if (!taken?.size) return;
        const alone = [...taken].flatMap(([n, sees]) => (ids[n - 1] ? [{ id: ids[n - 1]!, sees }] : []));
        await ctx.runMutation(internal.photos.recognised, { photo, alone });
      }

      /** The step for the visitor begins when there is a name to show, although the workshop is opened before that. */
      async function cutting(look: Promise<Seen>, photo: string): Promise<{ seen: Seen; done: CutResult }> {
        const job: Promise<CutJob> = look.then((s) => ({
          photo,
          things: s.things.map(({ id, up, box: b }) => ({ id, up, box: [b.x, b.y, Math.min(1, b.x + b.w), Math.min(1, b.y + b.h)] })),
        }));
        const work = crew.cut(job);
        work.catch(() => {}); // awaited below
        const seen = await look;
        const [first, ...rest] = seen.things;
        const label = `Cutting out the ${first!.name}${rest.length ? ` and ${rest.length} more` : ''}`;
        const done = await log.run({ key: 'cut', label, partner: 'Daytona' }, async () => ({ value: await work, micros: 0 }));
        return { seen, done };
      }
    } catch (error) {
      const problem: PhotoProblem = error instanceof NoGood ? error.problem : error instanceof Closed ? 'closed' : whose(error);
      if (!(error instanceof NoGood)) report(error, 'photo');
      await ctx.runMutation(internal.photos.giveUp, { photo, problem, why: messageOf(error) });
    } finally {
      await posted();
    }
  },
});

/** Without a workshop there are only our own tables, and the visitor is told so. */
const whose = (error: unknown): PhotoProblem => (error instanceof Error && error.name === 'Costly' ? 'error' : 'closed');

function together(seen: Seen, done: CutResult): Thing[] {
  return seen.things.flatMap((s) => {
    const cut = done.things.find((t) => t.id === s.id);
    if (!cut || cut.outline.length < 24) return [];
    const { outline, box, colour, quality } = cut;
    return [{ ...s, outline, box, colour, quality }];
  });
}
