import { describe, expect, test, vi } from 'vitest';
import table from '../public/tables/breakfast/table.json';
import { bathScript, bathSheet } from '../shared/examples/bath';
import type { Mark } from '../shared/types';
import type { RawPage } from '../writer';
import { api, internal } from './_generated/api';
import { broughtBy } from './chain/show';
import { CUT_OFF, instead } from './partners/fake';
import { DEVICE, OTHER, ask, backend, photograph, theEnd, until, wholeShow } from './test.setup';

const PIECES = ['wake', 'title', 'stars', 'meet', 'grill', 'guess', 'evidence', 'inside', 'truth', 'button', 'end'];
const clip = () => ({ mp3: new ArrayBuffer(1000), seconds: 2 });

describe('a show', () => {
  test('arrives scene by scene in the order of the stage', async () => {
    const { show, scenes } = await wholeShow(backend());
    expect(show.status).toBe('done');
    expect(scenes.map((s) => s.piece)).toEqual(PIECES);
    expect(scenes.map((s) => s.n)).toEqual(PIECES.map((_, n) => n));
    expect(show.last).toBe(10);
    expect(show.grumbles.length).toBeGreaterThan(2);
    expect(show.steps.every((s) => s.endedAt !== null)).toBe(true);
    expect(scenes.find((s) => s.piece === 'evidence')!.pins).toEqual([{ fact: 'f2', say: bathSheet.facts[1]!.say, quote: bathSheet.facts[1]!.quote, site: 'The Scientist' }]);
  });

  test('is the same film on every phone, down to the label of the silent witness', async () => {
    const t = backend();
    const { code } = await wholeShow(t);
    const header = async (device: string) => (await t.query(api.shows.view, { code, device }))!.header!;
    expect((await header(DEVICE)).cast.some((r) => r.really)).toBe(true);
    expect(await header(OTHER)).toEqual(await header(DEVICE));
  });

  test('can be a soap opera, and can be played with a visitor’s own photo', async () => {
    const t = backend();
    const { photoId, view } = await photograph(t);
    expect(view.things).toHaveLength(8);
    await t.mutation(api.photos.drop, { device: DEVICE, photoId, thing: 't8' });
    const answer = await t.mutation(api.shows.ask, { device: DEVICE, photoId, question: 'Why do onions make me cry?', kind: 'soap' });
    const show = await theEnd(t, (answer as { code: string }).code);
    expect(show.status).toBe('done');
    expect(show.header!.title).toBe('Toxic Love');
    expect(show.photo.things.map((x) => x.id)).not.toContain('t8');
  });

  test('tells the writer whom nobody recognises without the photo', async () => {
    const t = backend();
    instead.cut = ({ things }: { things: { id: string; up: number }[] }) => ({
      things: table.things.filter((x) => things.some((y) => y.id === x.id && y.up === x.up)), empty: '', row: 'jpeg',
    });
    instead.glance = () => new Map([[1, 'dark lump'], [40, 'nobody']]);
    let wish = '';
    instead.script = (a: { user: { text: string }[] }) => ((wish = JSON.stringify(a.user)), bathScript);
    const { photoId } = await photograph(t);
    await until(() => t.query(api.photos.view, { photoId }), (p) => p!.steps.some((s) => s.key === 'glance' && s.endedAt !== null));
    const { code } = (await t.mutation(api.shows.ask, { device: DEVICE, photoId, question: 'Why do my fingers go wrinkly?', kind: 'detective' })) as { code: string };
    expect((await theEnd(t, code)).status).toBe('done');
    expect(wish).toMatch(/t1 = [^\\]*a stranger sees: dark lump/);
  });

  test('that is asked before the photo is cut waits for it', async () => {
    const t = backend();
    let cut = () => {};
    instead.cut = () => new Promise((done) => (cut = () => done({ things: [], empty: '' })));
    const file = await t.run((ctx) => ctx.storage.store(new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, 4, 176, 6, 64, 3, 0, 0, 0])])));
    const photoId = await t.mutation(api.photos.start, { device: DEVICE, file, width: 1600, height: 1200 });
    const { code } = (await t.mutation(api.shows.ask, { device: DEVICE, photoId, question: 'Why is the sky blue?', kind: 'soap' })) as { code: string };
    await until(() => t.query(api.shows.view, { code, device: DEVICE }), (s) => s!.ask !== null);
    expect((await t.query(api.shows.view, { code, device: DEVICE }))!.header).toBeNull();
    cut(); // nothing was cut out: the photo fails, and the show with it, at once
    const show = await theEnd(t, code);
    expect(show.status).toBe('failed');
    expect(show.problem!.say).toContain('photo');
  });

  test('keeps a scene back until its voices are there', async () => {
    const t = backend();
    let speak = () => {};
    const ready = new Promise<void>((done) => (speak = done));
    instead.speak = async ({ text }: { text: string }) => {
      if (/myself/i.test(text)) await ready;
      return clip();
    };
    const code = await ask(t);
    const before = await until(() => t.query(api.shows.scenes, { code }), (s) => s.length === 9);
    expect(before.at(-1)!.piece).toBe('truth');
    expect(before[0]!.clips).toHaveLength(2);
    expect(before[0]!.clips[0]).toMatchObject({ beat: 0, seconds: 2 });
    speak();
    await theEnd(t, code);
    expect(await t.query(api.shows.scenes, { code })).toHaveLength(11);
  });

  test('goes on as captions when nobody can speak', async () => {
    instead.speak = () => Promise.reject(new Error('no voice'));
    const { show, scenes } = await wholeShow(backend());
    expect(show.status).toBe('done');
    expect(scenes.every((s) => s.clips.length === 0 && !s.skip)).toBe(true);
  });

  test('is refused kindly, and does not count', async () => {
    const t = backend();
    instead.gate = () => ({ verdict: 'no', why: 'private', question: 'x', search: ['', ''], say: 'The table does not gossip about people.' });
    const { show, scenes } = await wholeShow(t);
    expect(show).toMatchObject({ status: 'refused', problem: { kind: 'private', say: 'The table does not gossip about people.' } });
    expect(scenes).toEqual([]);
    expect((await t.query(api.house.status, { device: DEVICE })).left.you).toBe(2);
  });

  test('is not made from pages that prove nothing', async () => {
    instead.sheet = () => ({ ...bathSheet, facts: bathSheet.facts.map((f) => ({ ...f, quote: 'this sentence stands nowhere at all' })) });
    const { show } = await wholeShow(backend());
    expect(show).toMatchObject({ status: 'failed', problem: { kind: 'no-sources' } });
    expect(show.steps.filter((s) => s.key.startsWith('sheet'))).toHaveLength(2);
  });

  test('says who really brought the pages', () => {
    const raw: RawPage[] = [['a.org', 'Firecrawl'], ['b.org', 'TinyFish'], ['c.org', 'TinyFish']].map(([site, by]) => ({ url: `https://${site}/1`, by: by as RawPage['by'] }));
    const read = raw.map(({ url }) => ({ url, title: '', site: url.slice(8, 13), text: '' }));
    expect(broughtBy(raw, read)).toEqual({ note: 'a.org, b.org, c.org', partner: 'TinyFish' });
    expect(broughtBy(raw, [])).toEqual({});
  });

  test('keeps a remark of the dressing room to itself when it gives the answer away', async () => {
    instead.grumble = () => [{ thing: 't1', text: 'A nerve did it, I bet.', mood: 'sly' }, { thing: 't2', text: 'I am still asleep.', mood: 'tired' }];
    const { show } = await wholeShow(backend());
    expect(bathSheet.secret).toContain('nerve');
    expect(show.grumbles.map((g) => g.thing)).toEqual(['t2']);
  });

  test('a second version with the answer in its title goes on stage without that title', async () => {
    instead.script = () => bathScript.replace(/^TITLE: .*/m, 'TITLE: The Nerve Did It');
    const { show } = await wholeShow(backend());
    expect(show).toMatchObject({ status: 'done', header: { title: 'The Open Case' } });
  });

  test('is made after all when the first pages knew only one half: the second search looks for the other', async () => {
    const asked: string[] = [];
    instead.search = ((wish: { query: string }) => void asked.push(wish.query)) as never;
    let round = 0;
    instead.sheet = () => (++round === 1 ? { lacks: 'why does wind feed a fire' } : structuredClone(bathSheet));
    const { show } = await wholeShow(backend());
    expect(show.status).toBe('done');
    expect(asked).toEqual([expect.any(String), 'why does wind feed a fire']);
    expect(show.steps.map((s) => s.label)).toContain('One piece is still missing, so reading on');
    expect(JSON.stringify(show.steps)).not.toContain('wind'); // the list is read before the vote
  });

  test('asks the encyclopedia first when the writer of the sheet knows its articles, and the web only after that', async () => {
    const asked: string[] = [], titles: string[][] = [];
    instead.search = ((wish: { query: string }) => void asked.push(wish.query)) as never;
    instead.articles = ((names: string[]) => void titles.push(names)) as never;
    let round = 0, short = 1;
    instead.sheet = () => (++round <= short ? { lacks: `half number ${round}`, articles: ['Brittleness', 'Polymer'], helps: [] } : structuredClone(bathSheet));
    expect((await wholeShow(backend())).show.status).toBe('done');
    expect([asked.slice(1), titles]).toEqual([[], [['Brittleness', 'Polymer']]]);
    [round, short] = [0, 2];
    const { show } = await wholeShow(backend());
    expect(show.status).toBe('done');
    expect([asked.at(-1), titles.length]).toEqual(['half number 2', 2]);
    expect(show.steps.find((s) => s.partner === 'Wikipedia')).toMatchObject({ key: 'search-2', note: 'Wikipedia' });
  });

  test('a question with two halves is looked up twice, side by side, and both halves lie on the desk', async () => {
    const page = (site: string, about: string): RawPage[] => [{ url: `https://${site}/`, title: about, markdown: Array.from({ length: 9 }, (_, i) => `Paragraph ${i} explains ${about}, because researchers have looked at it for a long time.`).join('\n\n') }];
    const halves = ['why glass shatters', 'why plastic bends'], asked: string[] = [], desks: string[] = [];
    instead.gate = () => ({ verdict: 'ok', why: null, question: 'Why does glass break but plastic bends?', search: ['why glass breaks', 'brittle fracture'], halves, say: null });
    instead.search = ((wish: { query: string }) => (asked.push(wish.query), page(`${wish.query.split(' ')[1]}.edu`, wish.query))) as never;
    instead.sheet = (ask: { user: { text: string }[] }) => (desks.push(ask.user.map((u) => u.text).join('\n')), structuredClone(bathSheet));
    const { show } = await wholeShow(backend());
    expect(asked.slice(0, 2)).toEqual(halves);
    expect(show.steps.filter((s) => s.key === 'search')).toHaveLength(1);
    expect(show.steps.find((s) => s.key === 'search')!.note).toBe('glass.edu, plastic.edu');
    expect(desks[0]).toContain('glass.edu');
    expect(desks[0]).toContain('plastic.edu');
  });

  test('when one half of the question stays open to the end, the other half is played', async () => {
    const question = 'Why does glass break but plastic bends?', desks: string[] = [];
    instead.gate = () => ({ verdict: 'ok', why: null, question, search: [question, question], halves: [question, question], say: null });
    instead.sheet = (ask: { user: { text: string }[] }) => (desks.push(ask.user.at(-1)!.text), desks.length < 3 ? { lacks: 'why plastic bends', helps: [] } : { ...structuredClone(bathSheet), question: 'Why does glass break?', half: true });
    const { show } = await wholeShow(backend());
    expect(show).toMatchObject({ status: 'done', question });
    expect(desks.map((d) => d.includes('no more pages'))).toEqual([false, false, true]);
  });

  test('looks a third time when it is known what is still missing, and then gives up', async () => {
    const asked: string[] = [];
    instead.search = ((wish: { query: string }) => void asked.push(wish.query)) as never;
    let round = 0;
    instead.sheet = () => (++round < 3 ? { lacks: `half number ${round}`, helps: [] } : structuredClone(bathSheet));
    expect((await wholeShow(backend())).show.status).toBe('done');
    expect(asked.slice(1)).toEqual(['half number 1', 'half number 2']);
    round = -9;
    const { show } = await wholeShow(backend());
    expect(show).toMatchObject({ status: 'failed', problem: { kind: 'no-sources' } });
    expect(show.steps.filter((s) => s.key.startsWith('sheet'))).toHaveLength(3);
  });

  test('about something serious has no vote and says whom to talk to', async () => {
    instead.gate = () => ({ verdict: 'quiet', why: null, question: 'Why does Grandpa forget my name?', search: ['Why does Grandpa forget my name?', ''], say: 'Talk to a person you trust.' });
    instead.sheet = () => ({ ...bathSheet, tone: 'gentle', ask: '', choices: [], secret: [] });
    instead.script = () => GENTLE;
    const { show, scenes } = await wholeShow(backend());
    expect(show).toMatchObject({ status: 'done', tone: 'gentle', hint: 'Talk to a person you trust.', ask: null, choices: [] });
    expect(scenes.map((s) => s.piece)).toEqual(['wake', 'title', 'stars', 'meet', 'inside', 'truth', 'end']);
    expect(scenes.some((s) => s.skip)).toBe(false);
  });
});

describe('when something is wrong with the play', () => {
  test('a scene with a broken rule is written anew once and then left out', async () => {
    const asked: string[] = [];
    instead.check = (a: { user: { text: string }[] }) => {
      const scene = a.user[1]!.text;
      if (!/# The scene to test[\s\S]*SCENE: button/.test(scene)) return { fine: true };
      asked.push(scene);
      return { fine: false, text: 'SCENE: button\nnella (sad): Still wrong. {f99}' };
    };
    instead.script = () => bathScript.replace('nella (shocked, to pott): You mean... I did this to MYSELF?', 'nella (shocked, to pott): You mean it was me? {f77}');
    const { show, scenes } = await wholeShow(backend());
    expect(show.status).toBe('done');
    expect(asked).toHaveLength(1);
    expect(asked[0]).toContain('there is no fact f77');
    expect(scenes.filter((s) => s.skip).map((s) => s.piece)).toEqual(['button']);
  });

  test('a scene without a claim stays when the small model spoils it: the better one decides, and at worst nothing changes', async () => {
    // Two films lost their quarrel because the small model wrote it anew as another scene.
    for (const second of [{ fine: true }, { fine: false, text: 'SCENE: guess\npott (calm): I know it already.' }]) {
      const models: string[] = [];
      instead.check = (a: { model: string; user: { text: string }[] }) => {
        if (!/# The scene to test[\s\S]*SCENE: meet/.test(a.user[1]!.text)) return { fine: true };
        models.push(a.model);
        return models.length === 1 ? { fine: false, text: 'SCENE: guess\npott (calm): I know it already.' } : second;
      };
      const { scenes } = await wholeShow(backend());
      expect(models).toEqual(['claude-haiku-5-5', 'claude-sonnet-5-6']);
      expect(scenes.some((s) => s.skip)).toBe(false);
      expect(JSON.stringify(scenes[3]!.beats)).toContain('IRONED');
    }
  });

  test('a repaired scene is the one that is played', async () => {
    instead.check = (a: { user: { text: string }[] }) =>
      /# The scene to test[\s\S]*SCENE: button/.test(a.user[1]!.text) ? { fine: false, text: 'SCENE: button\npott (tired): Case closed.' } : { fine: true };
    const { scenes } = await wholeShow(backend());
    expect(scenes[9]!.beats).toMatchObject([{ who: 'pott', text: 'Case closed.' }]);
  });

  test('without the vote, the big moment or the truth the plain answer closes the play', async () => {
    instead.check = (a: { user: { text: string }[] }) =>
      /# The scene to test[\s\S]*SCENE: inside/.test(a.user[1]!.text) ? Promise.reject(new Error('no answer')) : { fine: true };
    const { show, scenes } = await wholeShow(backend());
    expect(show).toMatchObject({ status: 'done', last: 8 });
    expect(scenes.map((s) => s.piece)).toEqual(['wake', 'title', 'stars', 'meet', 'grill', 'guess', 'evidence', 'truth', 'end']);
    expect(JSON.stringify(scenes[7]!.beats)).toContain('Your nerves do it.');
  });

  test('a script that stops in the middle ends with the plain answer', async () => {
    instead.script = () => bathScript.replace('* pin f2 "broken nerve"', `* pin f2 "broken nerve"\n${CUT_OFF}`);
    const { show, scenes } = await wholeShow(backend());
    expect(show.status).toBe('done');
    expect(scenes.map((s) => s.piece)).toEqual(['wake', 'title', 'stars', 'meet', 'grill', 'guess', 'truth', 'end']);
  });

  test('an opening against the rules is written again, once, with the reasons', async () => {
    const asks: string[] = [];
    instead.script = (a: { user: { text: string }[] }) => {
      asks.push(a.user.map((p) => p.text).join('\n'));
      return asks.length === 1 ? bathScript.replace('TITLE: The Big Soak', 'TITLE: The Nerve') : bathScript;
    };
    const { show } = await wholeShow(backend());
    expect(show).toMatchObject({ status: 'done', header: { title: 'The Big Soak' } });
    expect(asks).toHaveLength(2);
    expect(asks[1]).toContain('"nerve" in the header gives the answer away');
  });

  test('an opening that is only a little too long is played, and nobody waits for a second one', async () => {
    let written = 0;
    instead.script = () => {
      written++;
      const scene = '\n\nSCENE: button\nteapot (proud, to us): One more thing.';
      return bathScript
        .replace(/^TAGLINE: .*/m, 'TAGLINE: The nerve of it.')
        .replace(/^PLAN: .*/m, (plan) => plan.replace(', end', ', button, button, button, end'))
        .replace(/\n\n(?=SCENE: end)/, `${scene.repeat(3)}\n\n`);
    };
    const t = backend(), { code, show, scenes } = await wholeShow(t);
    expect(written).toBe(1);
    expect(show).toMatchObject({ status: 'done', header: { title: 'The Big Soak', tagline: '' } }); // the word that says too much is gone
    expect(scenes).toHaveLength(2 + 12);
    const { steps } = (await t.query(internal.shows.dossier, { code }))!;
    expect(steps.find((s) => s.key === 'script-1')).toMatchObject({ spared: 'plan: at most 11 scenes, not 12; secret: "…" in the header gives the answer away' });
  });

  test('nothing that can be played at all fails with one sentence', async () => {
    instead.script = () => 'I would rather not.';
    const { show } = await wholeShow(backend());
    expect(show.status).toBe('failed');
    expect(show.problem!.say).toMatch(/^Something went wrong/);
  });

  test('a photo without a workshop leads to our tables, not to an endless wait', async () => {
    instead.cut = () => Promise.reject(new Error('the workshop did not open'));
    const { view } = await photograph(backend());
    expect(view).toMatchObject({ status: 'failed', problem: 'closed' });
  });

  test('a file that is no photo is found out', async () => {
    const { view } = await photograph(backend(), new Uint8Array([60, 104, 116, 109, 108, 62]));
    expect(view).toMatchObject({ status: 'failed', problem: 'not-a-photo' });
  });

  test('when the action itself died the watchdog closes the play', async () => {
    const t = backend();
    let hang = () => {};
    const hangs = new Promise<void>((done) => (hang = done));
    instead.speak = ({ text }: { text: string }) => (/myself/i.test(text) ? (hang(), new Promise(() => {})) : clip());
    const code = await ask(t);
    await until(() => t.query(api.shows.scenes, { code }), (s) => s.length === 9);
    await hangs;
    // Whatever begins after the clock was put forward would be a sign of life. Only the two last scenes wait for their voices.
    await until(() => t.run((ctx) => ctx.db.query('steps').collect()), (s) => s.filter((x) => x.endedAt === null).map((x) => x.label.slice(0, 8)).join() === 'Scene 10,Scene 11');
    const show = await t.run((ctx) => ctx.db.query('shows').first());
    vi.spyOn(Date, 'now').mockReturnValue(new Date().getTime() + 100_000);
    await t.mutation(internal.shows.watch, { show: show!._id });
    expect((await theEnd(t, code)).status).toBe('done');
    expect((await t.query(api.shows.scenes, { code })).at(-1)!.piece).toBe('end');
  });
});

describe('who may know what', () => {
  test('another device sees the show, but neither whose it is nor the programme', async () => {
    const t = backend();
    const { code } = await wholeShow(t);
    const theirs = (await t.query(api.shows.view, { code, device: OTHER }))!;
    expect(theirs.yours).toBe(false);
    expect(theirs.programme).toBeNull();
    expect(JSON.stringify(theirs)).not.toContain(DEVICE);
    expect(JSON.stringify({ ...theirs, header: null })).not.toContain(bathSheet.facts[2]!.quote);
  });

  test('a guest who has seen the film to its end gets the programme, whether or not the family has finished', async () => {
    const t = backend();
    const { code } = await wholeShow(t);
    expect(await t.query(api.shows.programme, { code })).toMatchObject({ answer: bathSheet.answer });
    expect(await t.query(api.shows.programme, { code: 'zzzzzz' })).toBeNull();
    const show = await t.run((ctx) => ctx.db.query('shows').first());
    await t.run((ctx) => ctx.db.patch(show!._id, { status: 'writing' }));
    expect(await t.query(api.shows.programme, { code })).toBeNull();
  });

  test('the board names the right choice only when the film has', async () => {
    const t = backend();
    const { code } = await wholeShow(t);
    const right = async () => (await t.query(api.votes.board, { code }))!.right;
    const mark = (m: Mark, device = DEVICE) => t.mutation(api.shows.mark, { device, code, mark: m });
    expect(await right()).toBeNull();
    await mark('guess');
    expect(await right()).toBeNull();
    await mark('voted');
    expect(await right()).toBeNull();
    await mark('revealed', OTHER);
    expect(await right()).toBeNull();
    await mark('revealed');
    const board = (await t.query(api.votes.board, { code }))!;
    expect(board.choices[board.right!]!.text).toBe('Somebody inside pulled');
    await mark('before');
    expect((await t.query(api.votes.board, { code }))!.mark).toBe('revealed');
    await mark('finished');
    const { programme } = (await t.query(api.shows.view, { code, device: DEVICE }))!;
    expect(programme).toMatchObject({ right: board.right, steps: [bathSheet.facts[2]!.say, bathSheet.facts[3]!.say] });
  });

  test('votes count once for each voter and round, and only in their time', async () => {
    const t = backend();
    const { code } = await wholeShow(t);
    const vote = (round: 'before' | 'during' | 'after', choice: number, voter = 'grandma') => t.mutation(api.votes.put, { code, voter, name: ' Grandma  Ann ', round, choice });
    expect(await vote('before', 0)).toBe(true);
    expect(await vote('before', 2)).toBe(true);
    expect(await vote('before', 3)).toBe(false);
    expect(await vote('during', 1)).toBe(false);
    await t.mutation(api.shows.mark, { device: DEVICE, code, mark: 'guess' });
    expect(await vote('before', 0)).toBe(false);
    expect(await vote('during', 1)).toBe(true);
    expect(await vote('during', 0, 'dad1')).toBe(true);
    await t.mutation(api.shows.mark, { device: DEVICE, code, mark: 'voted' }); // the film goes on
    expect(await vote('during', 2)).toBe(false);
    const { votes } = (await t.query(api.votes.board, { code }))!;
    expect(votes).toHaveLength(3);
    expect(votes).toContainEqual({ name: 'Grandma Ann', round: 'before', choice: 2 });
    expect(votes.filter((v) => v.round === 'during').map((v) => v.choice).sort()).toEqual([0, 1]);
  });
});

const GENTLE = `TITLE: The Lamp Knows You
TAGLINE: About what stays.
SET: neon= | weather=clear | time=evening
PLAN: wake, meet, inside, truth, end
CAST: cup = t2 | The Cup | a child who asks | voice=dove | intro=Has a question.
CAST: lamp = t1 | The Lamp | somebody who listens | voice=velvet | intro=Has time tonight.

SCENE: wake
cup (sad, to lamp): Lamp? Are you awake?

SCENE: meet
lamp (loving, reach, to cup): That hurts. And it isn't your fault. {f1}

SCENE: inside | rig=signal | s1=eye | s2=brain | s3=letter | line=connections
lamp (calm, to us): A message sets off to find your name. {f2}
* send s1 s2
* dim s3

SCENE: truth
lamp (calm, to us): The illness breaks the connections. {f3}

SCENE: end
lamp (loving, to us): But the warm feeling stays. {f4}
`;
