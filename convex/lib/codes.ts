import type { Doc } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';

type Db = { db: QueryCtx['db'] };
const clean = (code: string) => code.toLowerCase().slice(0, 12);

export const byCode = (ctx: Db, code: string): Promise<Doc<'shows'> | null> =>
  ctx.db.query('shows').withIndex('by_code', (q) => q.eq('code', clean(code))).unique();
export const roomBy = (ctx: Db, code: string): Promise<Doc<'rooms'> | null> =>
  ctx.db.query('rooms').withIndex('by_code', (q) => q.eq('code', clean(code))).unique();

/** Without letters and numbers that look alike. Easy to say across a table, too many to guess. Shows and rooms share them: one votes on both at /v/. */
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789';
export async function newCode(ctx: MutationCtx): Promise<string> {
  for (;;) {
    const code = Array.from({ length: 6 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
    if (!(await byCode(ctx, code)) && !(await roomBy(ctx, code))) return code;
  }
}
