import { describe, expect, it } from 'vitest';
import { bathScript, bathSheet } from './examples/bath';
import { onionScript, onionSheet } from './examples/onion';
import { lint, lintOpening, lintScene, placeOfBigMoment } from './lint';
import { ScriptReader, isLine, isMove, lastScene, matchArgs, plainEnding, readScene, readScript } from './script';
import type { Sheet } from './types';

describe('the reader', () => {
  it.each([['bath', bathScript], ['onion', onionScript]])('reads the model play %s without a single problem', (_, text) => {
    expect(readScript(text).problems).toEqual([]);
  });

  it('knows where the story lives, and drops a place that nobody has built', () => {
    const at = (place: string) => readScript(bathScript.replace('SET: ', `SET: place=${place} | `));
    expect(at('Kitchen').script.header.set).toMatchObject({ place: 'kitchen', neon: 'BATHS' });
    expect(at('moon').script.header.set).not.toHaveProperty('place');
    expect(at('moon').problems.map((p) => p.level)).toEqual(['dropped']);
  });

  it('understands header, lines, moves and choices', () => {
    const { header, scenes } = readScript(bathScript).script;
    expect(header.title).toBe('The Big Soak');
    expect(header.plan).toEqual(['wake', 'meet', 'grill', 'guess', 'evidence', 'inside', 'truth', 'button', 'end']);
    expect(lastScene(header)).toBe(scenes.at(-1)!.n);
    expect(header.set).toEqual({ neon: 'BATHS', weather: 'rain', time: 'night', props: ['duck'] });
    expect(header.cast[4]).toEqual({
      id: 'sugar', body: 't8', name: 'Sugar', part: 'a silent witness', really: 'the nerve', voice: 'hush', wears: [],
      intro: 'Saw it all. Said nothing.',
    });
    expect(scenes.map((s) => s.piece)).toEqual(['wake', 'title', 'stars', 'meet', 'grill', 'guess', 'evidence', 'inside', 'truth', 'button', 'end']);
    expect(scenes.map((s) => s.n)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const grill = scenes[4]!;
    expect(grill.beats[0]).toEqual({
      k: 'line', who: 'pott', mood: 'stern', gesture: 'slam', to: 'water', facts: ['f1'],
      text: 'You soaked into her! You blew her up like a SPONGE!',
    });
    expect(scenes[5]!.choices).toEqual([
      { who: 'water', text: 'The water soaked in', right: false, common: true },
      { who: 'butter', text: 'The soap dried her out', right: false, common: false },
      { who: '?', text: 'Somebody inside pulled', right: true, common: false },
    ]);
    expect(scenes[6]!.beats[0]).toEqual({ k: 'move', verb: 'pin', args: ['f2'], text: 'broken nerve', big: false });
    expect(scenes[7]!.beats.filter(isMove).find((m) => m.big)?.args).toEqual(['vessel']);
    expect(scenes[10]!.tryIt).toMatch(/^Hold one hand/);
  });

  it('gives the same result however the text is chopped up', () => {
    const whole = readScript(bathScript).script;
    for (const size of [1, 7, 64]) {
      const reader = new ScriptReader();
      const events = [];
      for (let i = 0; i < bathScript.length; i += size) events.push(...reader.push(bathScript.slice(i, i + size)));
      events.push(...reader.end());
      expect(events.flatMap((e) => (e.type === 'scene' ? [e.scene] : [])).sort((a, b) => a.n - b.n)).toEqual(whole.scenes);
    }
  });

  it('hands out the header with title and star cards before the first scene is written', () => {
    const reader = new ScriptReader();
    const events = reader.push(bathScript.slice(0, bathScript.indexOf('pott (grumpy)')));
    expect(events.map((e) => (e.type === 'scene' ? e.scene.piece : e.type))).toEqual(['header', 'title', 'stars']);
    const stars = events.flatMap((e) => (e.type === 'scene' && e.scene.piece === 'stars' ? e.scene.beats : []));
    expect(stars.filter(isLine)[0]!.text).toBe('Inspector Pott. Always close to boiling.');
  });

  it('forgives fences, bold type, curly quotes, numbers and names instead of ids', () => {
    const { script, problems } = readScript('```\n**TITLE:** “Tea”\nCAST: pott = t1 | Inspector Pott | cop | voice=noir\nSCENE: 1. meet\n**Inspector Pott** (calm): “Hello.” {f1}\n* thunder\n```');
    expect(problems).toEqual([]);
    expect(script.header.title).toBe('Tea');
    expect(script.scenes[0]!.beats).toEqual([
      { k: 'line', who: 'pott', mood: 'calm', text: 'Hello.', facts: ['f1'] },
      { k: 'move', verb: 'thunder', args: [], big: false },
    ]);
  });

  it('drops what it does not know and says so', () => {
    const { script, problems } = readScript('TITLE: X\nCAST: a = t1 | A | a | voice=noir\nSCENE: meet\na (furious): Boo.\n* explode a\n* fx a wrinkle\nghost: Hi.\n<script>alert(1)</script>');
    expect(script.scenes[0]!.beats).toHaveLength(2);
    expect(problems.map((p) => p.level)).toEqual(['dropped', 'dropped', 'broken', 'dropped']);
  });

  it('lets a rig use only its own moves and only the parts that were filled in', () => {
    const say = (scene: string, move: string) => readScript(`TITLE: X\nCAST: a = t1 | A | a | voice=noir\nPAPER: blood = blood | art=blood\nSCENE: ${scene}\n${move}`).problems.length;
    expect(say('inside | rig=flow | stuff=blood | tube=vein', '* narrow half')).toBe(0);
    expect(say('inside | rig=flow | stuff=blood | tube=vein', '* faint a')).toBe(1);
    expect(say('inside | rig=layers | l1=skin | l2=fat', '* pull l2')).toBe(0);
    expect(say('inside | rig=layers | l1=skin | l2=fat', '* pull l3')).toBe(1);
  });
});

describe('the signature of a move', () => {
  const fits = (kind: string, word: string) => kind === word || (kind === 'who' && word === 'cup') || (kind === 'n' && /^\d+$/.test(word));
  it('checks required, optional and listed words', () => {
    expect(matchArgs('who:who to?:left|right', { args: ['cup'] }, fits)).toBeNull();
    expect(matchArgs('who:who to?:left|right', { args: ['cup', 'left'] }, fits)).toBeNull();
    expect(matchArgs('who:who to?:left|right', { args: ['cup', 'up'] }, fits)).toBe('too much: up');
    expect(matchArgs('who:who n:n', { args: ['cup'] }, fits)).toBe('n is missing (n)');
    expect(matchArgs('words:text', { args: [] }, fits)).toBe('needs words "in quotes"');
  });

  const { header } = readScript(bathScript).script;
  it('understands a station by its slot, its number, its picture and in the words of the manual', () => {
    const head = 'SCENE: inside | rig=signal | s1=hot | s2=atom | s3=hand';
    const said = (move: string) => {
      const { scene, problems } = readScene(header, 8, `${head}\n* ${move}`);
      return scene!.beats.map((b) => (isMove(b) ? [b.verb, ...b.args].join(' ') : '')).join() || problems.map((p) => p.level).join();
    };
    for (const move of ['send s1 s3', 'send 1 3', 'send hot hand', 'send from:hot to:s3', 'send from:s1 to:3']) expect(said(move)).toBe('send s1 s3');
    expect(said('send 1 4')).toBe('clumsy');
  });
});

describe('the rules', () => {
  it.each([['bath', bathScript, bathSheet], ['onion', onionScript, onionSheet]] as const)('let the model play %s pass', (_, text, sheet) => {
    expect(lint(readScript(text).script, sheet)).toEqual([]);
  });

  it('notice when the answer slips out before the vote, wherever it can be read', () => {
    const secrets = (from: string, to: string) => lint(readScript(bathScript.replace(from, to)).script, bathSheet).map((p) => `${p.where}: ${p.say}`);
    expect(secrets('intro=Saw it all. Said nothing.', 'intro=A bundle of nerves.')).toEqual(['secret: "nerve" in the header gives the answer away']);
    expect(secrets('Who was in that tub with you?', 'Was it your own blood?')).toEqual(['scene 3 (meet): "blood" gives the answer away before the guess']);
    expect(secrets('* shake water', '* sign water "NOT A NERVE"')).toEqual(['scene 4 (grill): "nerve" gives the answer away before the guess']);
    const shown = bathScript.replace('* shake water', '* show duck').replace('PAPER: duck = rubber duck', 'PAPER: duck = nerve cell');
    expect(lint(readScript(shown).script, bathSheet).map((p) => p.where)).toEqual(['scene 4 (grill)']);
  });

  it('check the order of the scenes before the first one is let out', () => {
    const say = (plan: string) => lintOpening(readScript(bathScript.replace(/PLAN: .*/, `PLAN: ${plan}`)).script.header, bathSheet).map((p) => p.say);
    expect(say('wake, meet, guess, inside, truth, end')).toEqual([]);
    expect(say('wake, meet, inside, guess, proof, truth, end')).toEqual([]);
    expect(say('wake, meet, inside, guess, truth, end')).toEqual(['between guess and truth there must be a proof or the inside: the answer is seen before it is said']);
    expect(say('meet, guess, inside, truth')).toEqual(expect.arrayContaining(['the first scene must be wake', 'the last scene must be end']));
    expect(say('wake, meet, truth, guess, inside, end')).toContain('truth comes after the guess');
  });

  it('send an opening back for what spoils the film, not for a word or a scene too many', () => {
    const level = (from: string | RegExp, to: string) => lintOpening(readScript(bathScript.replace(from, to)).script.header, bathSheet).map((p) => p.level);
    const plan = (n: number) => `PLAN: wake, meet, guess, evidence, inside, truth, ${'button, '.repeat(n - 7)}end`;
    expect([11, 12, 13, 14].map((n) => level(/PLAN: .*/, plan(n)).join())).toEqual(['', 'clumsy', 'clumsy', 'broken']);
    expect([5, 6, 7, 8].map((n) => level(/TITLE: .*/, `TITLE:${' soak'.repeat(n)}`).join())).toEqual(['', 'clumsy', 'clumsy', 'broken']);
    expect(level(/TAGLINE: .*/, 'TAGLINE: What a nerve.')).toEqual(['clumsy']); // a small line can be left out
    expect(level(/TITLE: .*/, 'TITLE: What a Nerve')).toEqual(['broken']);
  });

  it('know where the big moment belongs', () => {
    expect(placeOfBigMoment(readScript(bathScript).script.header.plan)).toBe('inside');
    expect(placeOfBigMoment(readScript(onionScript).script.header.plan)).toBe('proof');
  });

  it('name what is wrong with a bad play', () => {
    const bad = bathScript
      .replace('*! squeeze vessel', '* squeeze vessel')
      .replace('+ ? = Somebody inside pulled', '- ? = Somebody inside pulled')
      .replace('voice=honey', 'voice=noir')
      .replace('{f2}\n* clear', '{f9}\n* clear');
    const say = lint(readScript(bad).script, bathSheet).map((p) => p.say);
    expect(say).toEqual([
      'two roles have the voice noir',
      'choice 3 must be the right one (+): Somebody inside pulled',
      'there is no fact f9',
      'the big moment belongs here: exactly one move is marked *!, not 0',
    ]);
  });

  it('keep the choices in the order of the answer sheet, so that every vote means the same everywhere', () => {
    const swapped = bathScript.replace('- butter = The soap dried her out\n+ ? = Somebody inside pulled', '+ ? = Somebody inside pulled\n- butter = The soap dried her out');
    expect(lint(readScript(swapped).script, bathSheet)).toHaveLength(2);
  });

  it('ask for quiet when the question is serious', () => {
    const sheet: Sheet = { ...bathSheet, tone: 'gentle' };
    const quiet = readScript(`TITLE: The Long Sleep
TAGLINE: A quiet question.
PLAN: wake, inside, truth, end
CAST: pot = t1 | Old Pot | a friend | voice=granny | intro=Has time for you.
CAST: cup = t2 | Little Cup | the one who asks | voice=dove | intro=Wants to know.

SCENE: wake
cup (sad, to pot): Can I ask you something?

SCENE: inside | rig=body | view=chest
* point heart
pot (calm): This is the heart. {f3}
* relax heart

SCENE: truth
pot (calm, to us): It is nobody's fault. {f3,f4}

SCENE: end
pot (loving, to cup): Ask me again whenever you like.`).script;
    expect(lint(quiet, sheet)).toEqual([]);
    expect(lint(readScript(bathScript).script, sheet).length).toBeGreaterThan(5);
  });
});

describe('repairs', () => {
  it('reads a rewritten scene with the cast of the play', () => {
    const { header, scenes } = readScript(bathScript).script;
    const { scene, problems } = readScene(header, 4, 'SCENE: grill | who=water\npott (stern): Out with it! {f1}\n* shake water');
    expect(problems).toEqual([]);
    expect(scene).toMatchObject({ n: 4, piece: 'grill', opts: { who: 'water' } });
    expect(lintScene(scene!, scenes.filter((s) => s.n === 0 || s.n === 3), header, bathSheet)).toEqual([]);
  });

  it('goes on when a scene had to be left out, but takes no scene that was never planned', () => {
    const { header, scenes } = readScript(bathScript).script;
    const written = scenes.filter((s) => s.n === 0 || s.n > 2);
    const withoutGrill = written.filter((s) => s.piece !== 'grill');
    for (const s of withoutGrill) expect(lintScene(s, withoutGrill.filter((b) => b.n < s.n), header, bathSheet)).toEqual([]);
    const { scene } = readScene(header, 4, 'SCENE: run | a=pott | b=nella\n* go pott nella');
    expect(lintScene(scene!, written.slice(0, 2), header, bathSheet).map((p) => p.say)).toEqual(['the plan has no run here']);
  });

  it('ends a play with the plain answer when the rest cannot be made', () => {
    const { header } = readScript(bathScript).script;
    const [truth, end] = plainEnding(bathSheet, 8);
    expect([truth!.n, end!.n]).toEqual([8, 9]);
    expect(truth!.beats.map((b) => b.text).join(' ')).toBe(bathSheet.answer);
    expect(end!.tryIt).toBe(bathSheet.tryIt);
    expect(truth!.beats.filter(isLine).every((l) => l.facts.length > 0)).toBe(true);
    expect(header.cast).toHaveLength(5);
  });
});
