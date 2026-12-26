import type { Gate } from './gate';

/** One search, in the words of Firecrawl's `POST /v2/search`. */
export interface Search {
  query: string;
  limit: number;
  includeDomains?: string[];
  safe: boolean;
  timeout: number;
}
/** One line of the list that a search brings. */
export interface Found {
  url: string;
  title?: string | null;
  about?: string | null;
}
/** A page that was read. */
export interface RawPage {
  url: string;
  title?: string | null;
  markdown?: string | null;
  /** Who brought it. */
  by?: 'Firecrawl' | 'TinyFish' | 'Wikipedia';
}
/** What the writer of the answer sheet gets to read, and what every quote is checked against. */
export interface Page {
  url: string;
  title: string;
  site: string;
  text: string;
  /** It has some of the words, but never together: probably it speaks about something else. */
  aside?: true;
}

/** Places where anybody writes anything, the big shops, and places that show no text without signing in. */
const NOISE = [
  'reddit.com', 'quora.com', 'pinterest.com', 'youtube.com', 'tiktok.com', 'facebook.com', 'instagram.com', 'x.com',
  'threads.com', 'medium.com', 'substack.com', 'stackexchange.com', 'answers.com', 'brainly.com', 'brainly.in', 'chegg.com', 'coursehero.com', 'amazon.com', 'ebay.com', 'etsy.com', 'linkedin.com',
];

/** Museums, universities, journals and offices first, then good science desks, then everybody else. */
const TRUST: [number, RegExp][] = [
  [3, /(\.edu|\.gov|\.mil|\.ac\.[a-z]{2}|\.edu\.[a-z]{2}|\.gov\.[a-z]{2}|(^|\.)nhs\.uk|\.int)$/],
  [3, /(^|\.)(nature\.com|science\.org|plos\.org|pnas\.org|cell\.com|royalsociety\.org|acs\.org|aps\.org|rsc\.org|aip\.org|si\.edu|exploratorium\.edu|nasa\.gov|esa\.int|britannica\.com|sciencemuseum\.org\.uk|nhm\.ac\.uk|amnh\.org|mayoclinic\.org|hopkinsmedicine\.org|kidshealth\.org|alz\.org|alzheimers\.org\.uk|clevelandclinic\.org|kew\.org|cern\.ch|avma\.org|merckvetmanual\.com|rspca\.org\.uk|aspca\.org|cats\.org\.uk|bluecross\.org\.uk|mariecurie\.org\.uk|ecb\.europa\.eu|bankofengland\.co\.uk)$/],
  [2, /(^|\.)(scientificamerican\.com|smithsonianmag\.com|nationalgeographic\.(com|org)|newscientist\.com|physicsworld\.com|the-scientist\.com|sciencenews\.org|theconversation\.com|bbc\.(com|co\.uk)|livescience\.com|space\.com|quantamagazine\.org|sciencealert\.com|medlineplus\.gov|khanacademy\.org|wikipedia\.org|sciencefocus\.com|popsci\.com|eff\.org|mozilla\.org|ietf\.org|w3\.org|cloudflare\.com|snexplores\.org|howstuffworks\.com|childrensmuseum\.org|wonderopolis\.org|vcahospitals\.com|physicsclassroom\.com|snopes\.com|investopedia\.com|imf\.org|worldbank\.org)$/],
];
export function trust(url: string): number {
  const host = hostOf(url);
  return TRUST.find(([, pattern]) => pattern.test(host))?.[0] ?? 1;
}

/** What a shop's address looks like. `srsltid` hangs on every page that Google knows as an offer; the blog is Shopify's. */
const SHOP_HOST = /(^|[.-])(shop|store|myshopify)([.-]|$)/;
const SHOP_PATH = /^\/(products?|collections|shop|store|cart|blogs\/[^/]+)\/[^/]|[?&]srsltid=/;
const TILL = /\b(add to (cart|bag|basket)|your (cart|bag|basket)|(continue|proceed) to checkout|buy now|shop now|free shipping|money[- ]back guarantee)\b/gi;
/** Whoever wants to sell something is no witness, however right the page may be. The gift shop of a museum does no harm. */
export function isShop({ url, markdown }: RawPage): boolean {
  if (trust(url) > 1) return false;
  const host = hostOf(url);
  if (SHOP_HOST.test(host) || SHOP_PATH.test(url.slice(url.indexOf(host) + host.length))) return true;
  return new Set((markdown?.match(TILL) ?? []).map((w) => w.toLowerCase())).size >= 2;
}
const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

/** Places that explain things well and answer quickly. They are asked by themselves, because the first ten of the whole web are often shops and small blogs. */
const KNOWN = [
  'exploratorium.edu', 'nasa.gov', 'si.edu', 'loc.gov', 'noaa.gov', 'usgs.gov', 'nih.gov', 'nhs.uk', 'mayoclinic.org', 'kidshealth.org', 'alz.org',
  'acs.org', 'physicsclassroom.com', 'britannica.com', 'wikipedia.org', 'scientificamerican.com', 'smithsonianmag.com', 'nationalgeographic.com',
  'livescience.com', 'theconversation.com', 'snexplores.org', 'howstuffworks.com', 'bbc.co.uk',
  'vcahospitals.com', 'cornell.edu', 'rspca.org.uk', 'bluecross.org.uk',
];

/** The first time the places we know, in both ways of asking, and the whole web, side by side. The second time the whole web in wider words. */
export function searchesFor({ search: [exact, wide] }: Pick<Gate, 'search'>, wider: boolean): Search[] {
  return wider ? [wish(wide)] : [{ ...wish(exact), includeDomains: KNOWN }, { ...wish(wide), includeDomains: KNOWN }, wish(exact)];
}
/** One thing, at the places we know and in the whole web. */
export const everywhere = (query: string): Search[] => [{ ...wish(query), includeDomains: KNOWN }, wish(query)];
// Naming those we do not want would take Firecrawl six seconds longer. `whatToRead` leaves them out.
const wish = (query: string): Search => ({ query: query.slice(0, 300), limit: 10, safe: true, timeout: 11_000 });

const isNoise = (site: string) => NOISE.some((n) => site === n || site.endsWith(`.${n}`));

/**
 * Which addresses are worth reading, the best first. Long papers in PDF are slow and cost a credit for every page.
 * `trusted`: only of those one can trust.
 */
export function whatToRead(found: Found[], question: string, trusted = false): string[] {
  const wanted = stems(question), core = coreOf(question), sites = new Set<string>();
  return found
    .flatMap(({ url, title, about }, rank) => {
      const site = hostOf(url), low = `${title ?? ''} ${about ?? ''} ${url}`.toLowerCase(), hits = wanted.filter((w) => low.includes(w)).length;
      const near = core.filter((w) => low.includes(w)).length;
      if (hits < Math.min(2, wanted.length) || (trusted && (trust(url) < 2 || near < Math.min(2, core.length)))) return [];
      if (!site || isNoise(site) || isShop({ url }) || /\.pdf($|[?#])/i.test(url)) return [];
      return [{ url, site, worth: trust(url) * 2 - rank * 0.4 + Math.min(hits, 5) * 0.5 + Math.min(near, 3) * 0.8 }];
    })
    .sort((a, b) => b.worth - a.worth)
    .filter(({ site }) => !sites.has(site) && sites.add(site))
    .map(({ url }) => url);
}

const LETTERS_A_PAGE = 7_000;
const LETTERS_IN_ALL = 28_000;
const FEWEST_LETTERS = 500;
export const MOST_PAGES = 5;

/** The best pages, each cut down to the passages that speak about the question. */
export function pickPages(raw: RawPage[], question: string): Page[] {
  const wanted = stems(question), core = coreOf(question);
  const pages = raw.flatMap((r, rank): { page: Page; worth: number }[] => {
    const site = hostOf(r.url);
    if (!site || !r.markdown || isNoise(site) || isShop(r)) return [];
    const { text, hits } = passages(r.markdown, wanted, LETTERS_A_PAGE);
    if (text.length < FEWEST_LETTERS || hits < 2) return [];
    const title = tidy(r.title ?? site).slice(0, 160);
    const near = Math.max(...text.toLowerCase().split('\n\n').map((p) => core.filter((w) => p.includes(w)).length));
    const aside = near < Math.min(2, core.length);
    const worth = trust(r.url) * 2 - rank * 0.4 + Math.min(hits, 10) * 0.15 + Math.min(near, 3) * 0.8 - (aside ? 5 : 0);
    return [{ page: { url: r.url, title, site: siteName(site), text, ...(aside && { aside }) }, worth }];
  });
  const seen = new Set<string>();
  return onTheDesk(
    pages
      .sort((a, b) => b.worth - a.worth)
      .map(({ page }) => page)
      .filter(({ url, site }) => {
        // every article of the encyclopedia has its own subject and its own authors
        const place = site === 'Wikipedia' ? url : site;
        return !seen.has(place) && seen.add(place);
      }),
  );
}
/** As much as the writer of the sheet can read. */
function onTheDesk(pages: Page[]): Page[] {
  let left = LETTERS_IN_ALL;
  return pages.slice(0, MOST_PAGES).flatMap((page) => {
    if (left < FEWEST_LETTERS) return [];
    const text = page.text.slice(0, left);
    left -= text.length;
    return [{ ...page, text }];
  });
}
/** The pages about the one thing and those about the other, in turn, so that neither pushes the other off the desk. */
export function inTurn(halves: Page[][]): Page[] {
  const longest = Math.max(...halves.map((h) => h.length)), all = Array.from({ length: longest }, (_, i) => halves.flatMap((h) => h[i] ?? [])).flat();
  return onTheDesk(all.filter((p, i) => all.findIndex((q) => q.url === p.url) === i));
}
/**
 * The first pages knew one half of the answer, the later ones were looked up for the other half. Those of the first that `helps`
 * names stay, or else the best two, whatever the later ones score: they are measured by the words of the missing half and would
 * push them all out.
 */
export function bothHalves(first: Page[], later: Page[], helps?: string[]): Page[] {
  const kept = (helps ? first.filter((p) => helps.includes(p.url)) : near(first)).slice(0, helps ? 3 : 2), known = new Set(kept.map((p) => p.url));
  return [...kept, ...later.filter((p) => !known.has(p.url))].slice(0, MOST_PAGES);
}
const near = (pages: Page[]) => pages.filter((p) => !p.aside);
/** Below this the second, wider search is worth its credits. */
export const enoughPages = (pages: Page[]): boolean => near(pages).length >= 2 && near(pages).some((p) => trust(p.url) >= 2);
/** With this much in hand nobody waits for one more slow page. */
export const plentyOfPages = (pages: Page[]): boolean => near(pages).length >= 4 || (near(pages).length >= 3 && near(pages).every((p) => trust(p.url) >= 2));

const LITTLE = new Set('the and for are was were with that this from what why how does do did when who which can could would should into have has had not but you your its about there their they them than then our out get gets make makes some any all always really just like'.split(' '));
const stem = (w: string) => w.replace(/(ings?|ers?|ed|es|s|ly|y)$/, '');
function stems(words: string): string[] {
  const all = words.toLowerCase().match(/[a-z0-9]{3,}/g) ?? [];
  return [...new Set(all.filter((w) => !LITTLE.has(w)).map(stem).filter((w) => w.length > 2))];
}
/** What it is all about: the words that stand in the question and in a search too. When nothing is said twice, all of them. */
function coreOf(words: string): string[] {
  const all = (words.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []).map(stem);
  const twice = stems(words).filter((w) => all.filter((a) => a === w).length > 1);
  return twice.length ? twice : stems(words);
}
const REASONS = /\b(because|cause[sd]?|due to|result(s|ing)?|therefore|that is why|researchers|scientists|study|studies|found that|leads? to|triggers?|myth|contrary)\b/i;

/** Keeps the order of the page and drops menus, link lists, captions and everything beside the point. */
function passages(markdown: string, wanted: string[], budget: number): { text: string; hits: number } {
  const all = tidy(markdown).split(/\n{2,}/).map((p) => p.replace(/\n/g, ' ').trim()).filter((p) => p.length > 60 && /[.!?]["”’)]?(\s|$)/.test(p));
  const scored = all.map((p, i) => {
    const low = p.toLowerCase();
    const found = wanted.filter((w) => low.includes(w)).length;
    return { p, i, found, score: found * 2 + (REASONS.test(p) ? 1.5 : 0) + (i < 4 ? 0.5 : 0) };
  });
  let left = budget;
  const kept = [...scored].sort((a, b) => b.score - a.score || a.i - b.i).filter((s) => {
    if (s.score < 1 || s.p.length > left) return false;
    left -= s.p.length + 2;
    return true;
  });
  return { text: kept.sort((a, b) => a.i - b.i).map((s) => s.p).join('\n\n'), hits: scored.filter((s) => s.found > 0).length };
}

/** Markdown to plain sentences: links keep their words, pictures, footnote marks and markup go. */
export function tidy(markdown: string): string {
  return markdown
    .replace(/\[\\?\[[^\]]{1,12}\]\]\([^)]*\)/g, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\((?:[^()]|\([^)]*\))*\)/g, '$1')
    .replace(/\\?\[\d+\\?\]|\^\d+\^/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, '')
    .replace(/[*_`]{1,3}/g, '')
    .replace(/\\([^\w\s])/g, '$1')
    .replace(/[\u00AD\u200B-\u200D\uFEFF]/g, '')
    .replace(/[ \t\u00A0]+/g, ' ')
    .trim();
}

const NAMES: Record<string, string> = {
  'the-scientist.com': 'The Scientist', 'physicsworld.com': 'Physics World', 'nasa.gov': 'NASA', 'loc.gov': 'Library of Congress',
  'britannica.com': 'Britannica', 'wikipedia.org': 'Wikipedia', 'en.wikipedia.org': 'Wikipedia', 'simple.wikipedia.org': 'Wikipedia',
  'nature.com': 'Nature', 'science.org': 'Science', 'scientificamerican.com': 'Scientific American', 'smithsonianmag.com': 'Smithsonian Magazine',
  'bbc.com': 'BBC', 'bbc.co.uk': 'BBC', 'livescience.com': 'Live Science', 'theconversation.com': 'The Conversation',
  'nhs.uk': 'NHS', 'exploratorium.edu': 'Exploratorium', 'nationalgeographic.com': 'National Geographic', 'newscientist.com': 'New Scientist',
  'acs.org': 'American Chemical Society', 'mayoclinic.org': 'Mayo Clinic', 'pubmed.ncbi.nlm.nih.gov': 'PubMed', 'ncbi.nlm.nih.gov': 'National Library of Medicine',
  'khanacademy.org': 'Khan Academy', 'sciencefocus.com': 'BBC Science Focus', 'clevelandclinic.org': 'Cleveland Clinic', 'investopedia.com': 'Investopedia',
};
/** "The Scientist" where we know it, the address otherwise. */
export const siteName = (host: string): string => NAMES[host] ?? Object.entries(NAMES).find(([h]) => host.endsWith(`.${h}`))?.[1] ?? host;
