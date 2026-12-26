import { describe, expect, it } from 'vitest';
import { bathSheet } from '../shared/examples/bath';
import { checkQuotes, isOnPage, isSolid, bare } from './quotes';
import { type Page, type RawPage, bothHalves, enoughPages, everywhere, inTurn, isShop, pickPages, plentyOfPages, searchesFor, tidy, trust, whatToRead } from './research';

const filler = (about: string, n: number) => Array.from({ length: n }, (_, i) => `Paragraph ${i} tells more about ${about} because researchers have looked at it for a long time.`).join('\n\n');
const raw = (url: string, markdown: string, title = 'A page'): RawPage => ({ url, title, markdown });
const question = 'Why do my fingers go wrinkly in the bath?';

describe('searchesFor', () => {
  it('asks the places we know and the whole web, and the second time in wider words', () => {
    const gate = { search: ['why fingers wrinkle in water', 'aquagenic wrinkling digital nerves'] as [string, string] };
    const [known, expert, web] = searchesFor(gate, false);
    expect([known!.query, expert!.query, web!.query]).toEqual([gate.search[0], gate.search[1], gate.search[0]]);
    expect(expert!.includeDomains).toEqual(known!.includeDomains);
    expect(known!.includeDomains).toContain('exploratorium.edu');
    expect(known!.includeDomains!.every((site) => trust(`https://${site}/`) > 1)).toBe(true);
    expect(web!.includeDomains).toBeUndefined();
    expect(searchesFor(gate, true)).toMatchObject([{ query: gate.search[1] }]);
    const [here, web2] = everywhere('nerve damage no wrinkles');
    expect([here!.query, web2!.query]).toEqual(['nerve damage no wrinkles', 'nerve damage no wrinkles']);
    expect([here!.includeDomains, web2!.includeDomains]).toEqual([known!.includeDomains, undefined]);
  });
});

describe('whatToRead', () => {
  const found = (url: string, title = 'A page', about = '') => ({ url, title, about });
  it('puts whom one can trust first, then the order of the search, and takes one page of each site', () => {
    const list = [
      found('https://wrinkles.example.com/a', 'Why fingers go wrinkly in the bath'),
      found('https://www.pinterest.com/pin/1', 'Wrinkly fingers'),
      found('https://www.binghamton.edu/a', 'Fingers', 'why they wrinkle in water'),
      found('https://www.binghamton.edu/b', 'Fingers', 'why they wrinkle in water'),
      found('https://www.utmb.edu/paper.pdf', 'Fingers'),
      found('https://soap-store.example.com/why', 'Fingers'),
      found('https://en.wikipedia.org/wiki/Finger', 'Finger', 'Fingers wrinkle in a bath'),
      found('https://earthquake.usgs.gov/earthquakes/eventpage/us7000u7lg', 'M 4.8'),
      found('nowhere'),
    ];
    expect(whatToRead(list, question)).toEqual(['https://www.binghamton.edu/a', 'https://wrinkles.example.com/a', 'https://en.wikipedia.org/wiki/Finger']);
    expect(whatToRead(list, question, true)).toEqual(['https://www.binghamton.edu/a', 'https://en.wikipedia.org/wiki/Finger']);
  });
  it('knows when there is enough to read', () => {
    const page = (url: string): Page => ({ url, title: '', site: '', text: '' }) as Page;
    const good = ['https://a.edu', 'https://b.edu'].map(page), plain = ['https://c.example.com', 'https://d.example.com'].map(page);
    expect(plentyOfPages([...good, page('https://c.edu')])).toBe(true);
    expect(plentyOfPages([...good, plain[0]!])).toBe(false);
    expect(plentyOfPages([...good, ...plain])).toBe(true);
  });
});

describe('trust', () => {
  it('knows whom to ask first', () => {
    expect(trust('https://www.binghamton.edu/news/1')).toBe(3);
    expect(trust('https://pubmed.ncbi.nlm.nih.gov/24416318/')).toBe(3);
    expect(trust('https://en.wikipedia.org/wiki/Finger')).toBe(2);
    expect(trust('https://finger-facts.example.com/')).toBe(1);
    expect(trust('https://fakebbc.com/')).toBe(1);
    expect(trust('no address')).toBe(1);
  });
});

describe('isShop', () => {
  const about = filler('wrinkled fingers in the bath', 9);

  it('knows a shop by its address or by its till', () => {
    // Both got into a real show.
    expect(isShop(raw('https://www.finchberry.com/blogs/finchberry/why-fingers-wrinkle-in-the-bath?srsltid=AY6', about))).toBe(true);
    expect(isShop(raw('https://www.finchberry.com/blogs/finchberry/why-fingers-wrinkle-in-the-bath', about))).toBe(true);
    expect(isShop(raw('https://www.earplanes.com/', `${about}\n\nYour Cart\n\nContinue to Checkout\n\nBuy Now`))).toBe(true);
    expect(isShop(raw('https://www.earplanes.com/product/earplanes', about))).toBe(true);
    expect(isShop(raw('https://soap-store.example.com/why', about))).toBe(true);
  });

  it('leaves alone who only has a shop, a blog or a word in common with one', () => {
    expect(isShop(raw('https://www.exploratorium.edu/store/fingers', `${about} Add to cart. Free shipping.`))).toBe(false);
    expect(isShop(raw('https://www.childrensmuseum.org/blog/why-do-my-ears-pop-when-im-in-an-airplane', about))).toBe(false);
    expect(isShop(raw('https://hospital.example.org/blogs/why-fingers-wrinkle', about))).toBe(false);
    expect(isShop(raw('https://history.example.com/how-people-store/onions', `${about} Buy now, pay later was new.`))).toBe(false);
  });

  it('keeps them away from the answer', () => {
    const pages = [raw('https://www.finchberry.com/blogs/finchberry/why-fingers-wrinkle-in-the-bath', about), raw('https://www.utmb.edu/a', about)];
    expect(pickPages(pages, question).map((p) => p.url)).toEqual(['https://www.utmb.edu/a']);
  });
});

describe('pickPages', () => {
  it('puts trusted pages first and leaves out forums, empty pages and pages about something else', () => {
    const pages = pickPages(
      [
        raw('https://wellness.example.com/a', filler('wrinkled fingers in the bath', 9)),
        raw('https://www.reddit.com/r/a', filler('wrinkled fingers in the bath', 9)),
        raw('https://old.reddit.com/r/a', filler('wrinkled fingers in the bath', 9)),
        raw('https://www.binghamton.edu/a', filler('wrinkled fingers in the bath', 9)),
        raw('https://www.binghamton.edu/b', filler('wrinkled fingers in the bath', 9)),
        raw('https://www.nature.com/a', filler('the history of steam engines', 9)),
        raw('https://www.nasa.gov/a', 'Please enable cookies.'),
        { url: 'https://www.bbc.com/a' },
      ],
      question,
    );
    expect(pages.map((p) => p.url)).toEqual(['https://www.binghamton.edu/a', 'https://wellness.example.com/a']);
    expect(enoughPages(pages)).toBe(true);
    expect(enoughPages(pages.slice(1))).toBe(false);
  });

  it('does not take a page that only has the words here and there for enough', () => {
    // For the candle and the campfire a page about burns came in, and with three trusted pages nobody looked any further.
    const about = 'Why does blowing put out a candle but make a campfire bigger? why does blowing put out a candle but feed a campfire airflow heat oxygen supply embers';
    const burns = raw('https://www.nhs.uk/burns', filler('burns from heat, for example at a campfire,', 5) + '\n\n' + filler('giving oxygen', 5));
    const candle = raw('https://van.physics.illinois.edu/ask/27883', filler('blowing on a candle', 9)), fire = raw('https://en.wikipedia.org/wiki/Campfire', filler('blowing on a campfire', 9));
    const pages = pickPages([burns, candle, fire], about);
    expect(pages.map((p) => [p.site, p.aside])).toEqual([['van.physics.illinois.edu', undefined], ['Wikipedia', undefined], ['NHS', true]]);
    expect(plentyOfPages(pages)).toBe(false);
    expect(enoughPages(pages)).toBe(true);
    expect(enoughPages([pages[0]!, pages[2]!])).toBe(false);
  });

  it('keeps the passages that speak about the question, in their order, within the budget', () => {
    const page = [
      '# Fingers', '[Home](/) [Shop](/shop)', filler('steam engines and their history', 80),
      'Wrinkled fingers come from the nerves. This happens because the blood vessels tighten in the bath.',
      filler('trains and railways', 80),
      'Scientists found that fingers with a damaged nerve do not go wrinkly in water at all, which surprised them.',
    ].join('\n\n');
    const [only] = pickPages([raw('https://www.binghamton.edu/a', page)], question);
    expect(only!.text.length).toBeLessThanOrEqual(7000);
    const [first, second] = [only!.text.indexOf('blood vessels tighten'), only!.text.indexOf('damaged nerve')];
    expect(first).toBeGreaterThan(0);
    expect(second).toBeGreaterThan(first);
    expect(only!.text).not.toContain('Shop');
  });

  it('never sends more than the budget', () => {
    const many = Array.from({ length: 9 }, (_, i) => raw(`https://uni${i}.edu/`, filler('wrinkled fingers in the bath', 300)));
    const pages = pickPages(many, question);
    expect(pages.length).toBeLessThanOrEqual(5);
    expect(pages.reduce((n, p) => n + p.text.length, 0)).toBeLessThanOrEqual(28_000);
  });
});

describe('inTurn', () => {
  const page = (site: string, letters = 100): Page => ({ url: `https://${site}/`, title: site, site, text: 'a'.repeat(letters) });
  const sites = (pages: Page[]) => pages.map((p) => p.site);
  it('gives both halves of a question a place on the desk', () => {
    const bread = ['a.edu', 'b.edu', 'c.edu', 'd.edu', 'e.edu'].map((s) => page(s));
    expect(sites(inTurn([bread, [page('biscuit.org'), page('a.edu'), page('crisp.org')]]))).toEqual(['a.edu', 'biscuit.org', 'b.edu', 'c.edu', 'crisp.org']);
    expect(sites(inTurn([[], [page('biscuit.org')]]))).toEqual(['biscuit.org']);
    expect(inTurn([[], []])).toEqual([]);
  });
  it('never sends more than the budget', () => {
    const long = (name: string) => [1, 2, 3].map((n) => page(`${name}${n}.edu`, 7000));
    expect(inTurn([long('a'), long('b')]).reduce((n, p) => n + p.text.length, 0)).toBe(28_000);
  });
});

describe('bothHalves', () => {
  const page = (site: string, aside?: true): Page => ({ url: `https://${site}/`, title: site, site, text: site, ...(aside && { aside }) });
  it('keeps the best of the first pages when the second half is looked up', () => {
    // "Why does a glass break but a plastic cup doesn't?": five pages about polymers pushed out the one that explained the glass.
    const later = ['a.edu', 'b.edu', 'c.edu', 'd.edu', 'e.edu'].map((s) => page(s));
    expect(bothHalves([page('glass.org'), page('walls.com', true), page('nih.gov')], later).map((p) => p.site)).toEqual(['glass.org', 'nih.gov', 'a.edu', 'b.edu', 'c.edu']);
    expect(bothHalves([page('b.edu')], later).map((p) => p.site)).toEqual(['b.edu', 'a.edu', 'c.edu', 'd.edu', 'e.edu']);
    // whoever has read them knows best which of them help
    expect(bothHalves([page('glass.org'), page('nih.gov'), page('walls.com')], later, ['https://walls.com/']).map((p) => p.site)).toEqual(['walls.com', 'a.edu', 'b.edu', 'c.edu', 'd.edu']);
    expect(bothHalves([page('glass.org')], later, []).map((p) => p.site)).toEqual(['a.edu', 'b.edu', 'c.edu', 'd.edu', 'e.edu']);
  });
});

describe('tidy', () => {
  it('makes sentences out of markdown', () => {
    expect(tidy('## Why\n\nThe **skin** folds.[\\[3\\]](#cite_3) See [this page](https://a.b/c_(d)) ![x](y.png)')).toBe('Why\n\nThe skin folds. See this page');
  });
});

describe('quotes', () => {
  const page = bare('The “outer layer” of skin — called the epi\u00ADdermis — is\npulled   down.[4] It’s a reflex, and 5% of people never notice it. Nothing else happens there.');

  it('finds a quote whatever its marks, dashes, spaces and soft hyphens look like', () => {
    expect(isOnPage('The "outer layer" of skin - called the epidermis - is pulled down.', page)).toBe(true);
    expect(isOnPage("It's a reflex, and 5% of people never notice it", page)).toBe(true);
    expect(isOnPage('The “outer layer” of skin … 5% of people never notice', page)).toBe(true);
  });

  it('does not find one that was changed, put together or cut inside a word', () => {
    expect(isOnPage('The outer layer of skin is pulled down', page)).toBe(false);
    expect(isOnPage('and 50% of people never notice it', page)).toBe(false);
    expect(isOnPage('5% of people never notice … The outer layer of skin', page)).toBe(false);
    expect(isOnPage('ayer of skin called the', page)).toBe(false);
    expect(isOnPage('pulled down', page)).toBe(false);
    expect(isOnPage('', page)).toBe(false);
  });
  it('does not take a sentence that the page itself doubts', () => {
    // As it comes from Firecrawl, before tidy() has taken the links and marks off.
    const wiki = bare(tidy('Hot water freezes sooner than cold.\\[ _[citation needed](https://en.wikipedia.org/wiki/Wikipedia:Citation_needed "Wikipedia:Citation needed")_\\] The effect is named after a schoolboy from Tanzania.[4]'));
    expect(isOnPage('Hot water freezes sooner than cold.', wiki)).toBe(false);
    expect(isOnPage('The effect is named after a schoolboy from Tanzania', wiki)).toBe(true);
    expect(isOnPage('Water boils at 100 degrees.', bare('Water boils at 100 degrees.[citation needed]'))).toBe(false);
  });

  const pages: Page[] = bathSheet.sources.map((s, i) => ({ ...s, text: bathSheet.facts.filter((f) => f.source === i).map((f) => `Before it. ${f.quote} After it.`).join(' ') }));

  it('lets a clean sheet through as it is', () => {
    expect(checkQuotes(bathSheet, pages)).toEqual({ sheet: bathSheet, lost: [] });
  });

  it('throws out what is not on the page, with its place in the mechanism, its source and its doubt', () => {
    const facts = bathSheet.facts.map((f) => (f.id === 'f3' || f.id === 'f5' ? { ...f, quote: 'this sentence is nowhere to be found' } : f));
    const { sheet, lost } = checkQuotes({ ...bathSheet, facts }, pages);
    expect(lost).toEqual(['f3', 'f5']);
    expect(sheet.chain).toEqual(['f4']);
    expect(isSolid(sheet)).toBe(false);
    expect(sheet.doubt).toBeNull();
    expect(sheet.sources).toHaveLength(2);
    for (const f of sheet.facts) expect(sheet.sources[f.source]!.site).toBe(bathSheet.sources[bathSheet.facts.find((x) => x.id === f.id)!.source]!.site);
  });

  it('puts a quote right that was given to the wrong page', () => {
    const facts = bathSheet.facts.map((f) => (f.id === 'f1' ? { ...f, source: 2 } : f));
    const { sheet, lost } = checkQuotes({ ...bathSheet, facts }, pages);
    expect(lost).toEqual([]);
    expect(sheet.facts[0]!.source).toBe(0);
  });
});
