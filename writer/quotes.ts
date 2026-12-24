import type { Sheet } from '../shared/types';
import type { Page } from './research';

const FEWEST_WORDS = 4;
/** Wikipedia's readers write "citation needed" behind a sentence that nobody has proven yet. */
const DOUBTED = 'citationneeded', DOUBTS = /\[\s*(?:citation needed|better source needed|dubious)[^[\]]*\]/gi;

/** Two texts are the same when only marks, spaces, capitals or invisible signs differ. Every letter and number counts. */
export const bare = (s: string): string =>
  s
    .normalize('NFKC')
    .replace(/[\u00AD\u200B-\u200D\uFEFF]/g, '')
    .replace(/\[\d+\]/g, '')
    .replace(DOUBTS, ` ${DOUBTED} `)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}%°]+/gu, ' ')
    .trim();

/** Is this quote on the page, word for word, and does the page itself stand by it? An ellipsis may leave something out, in the right order. */
export function isOnPage(quote: string, pageBare: string): boolean {
  const parts = quote.split(/\s*(?:\.{3}|…|\[\.{3}\]|\[…\])\s*/).map(bare).filter(Boolean);
  if (!parts.length || parts.some((p) => p.split(' ').length < FEWEST_WORDS)) return false;
  const page = ` ${pageBare} `;
  let from = 0;
  for (const part of parts) {
    const found = page.indexOf(` ${part} `, from);
    if (found < 0) return false;
    from = found + part.length;
  }
  return !page.startsWith(` ${DOUBTED} `, from + 1);
}

/** Throws out every fact whose quote is not on a page. A quote found on another page than named gets the right source. */
export function checkQuotes(sheet: Sheet, pages: Page[]): { sheet: Sheet; lost: string[] } {
  const texts = new Map(pages.map((p) => [p.url, bare(p.text)]));
  const has = (index: number, quote: string) => {
    const url = sheet.sources[index]?.url;
    return url !== undefined && isOnPage(quote, texts.get(url) ?? '');
  };
  const lost: string[] = [];
  const kept = sheet.facts.flatMap((f) => {
    const source = has(f.source, f.quote) ? f.source : sheet.sources.findIndex((_, i) => has(i, f.quote));
    if (source < 0) {
      lost.push(f.id);
      return [];
    }
    return [{ ...f, source }];
  });
  // Only sources that still carry a fact are named.
  const used = [...new Set(kept.map((f) => f.source))].sort((a, b) => a - b);
  const doubt = sheet.doubt?.fact && lost.includes(sheet.doubt.fact) ? null : sheet.doubt;
  return {
    sheet: {
      ...sheet,
      facts: kept.map((f) => ({ ...f, source: used.indexOf(f.source) })),
      chain: sheet.chain.filter((id) => !lost.includes(id)),
      doubt,
      sources: used.map((i) => sheet.sources[i]!),
    },
    lost,
  };
}

/** Enough to stand on: at least two proven steps of the mechanism. */
export const isSolid = (sheet: Sheet): boolean => sheet.chain.length >= 2;
