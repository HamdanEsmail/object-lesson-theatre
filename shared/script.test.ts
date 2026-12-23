import { describe, expect, it } from 'vitest';
import { bathScript, bathSheet } from './examples/bath';
import { onionScript, onionSheet } from './examples/onion';
import { leaks, lint } from './lint';
import { ScriptReader, isLine, isMove, matchArgs, readScript } from './script';

describe('the reader', () => {
  it.each([['bath', bathScript], ['onion', onionScript]])('reads the model play %s without a single problem', (_, text) => {
    expect(readScript(text).problems).toEqual([]);
  });

  it('understands header, lines, moves and choices', () => {
    const { header, scenes } = readScript(bathScript).script;
    expect(header.title).toBe('The Big Soak');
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
});

describe('the rules', () => {
  it.each([['bath', bathScript, bathSheet], ['onion', onionScript, onionSheet]] as const)('let the model play %s pass', (_, text, sheet) => {
    expect(lint(readScript(text).script, sheet)).toEqual([]);
  });

  it('notice when the answer slips out before the vote', () => {
    const { script } = readScript(bathScript.replace('intro=Saw it all. Said nothing.', 'intro=A bundle of nerves.'));
    expect(leaks(script, bathSheet.secret)).toEqual(['nerve']);
    expect(lint(script, bathSheet).map((p) => p.where)).toEqual(['secret']);
  });

  it('do not mind the same word after the vote', () => {
    expect(leaks(readScript(bathScript).script, bathSheet.secret)).toEqual([]);
  });

  it('name what is wrong with a bad play', () => {
    const bad = bathScript
      .replace('*! squeeze vessel', '* squeeze vessel')
      .replace('+ ? = Somebody inside pulled', '- ? = Somebody inside pulled')
      .replace('voice=honey', 'voice=noir')
      .replace('{f2}\n* clear', '{f9}\n* clear');
    const say = lint(readScript(bad).script, bathSheet).map((p) => p.say);
    expect(say).toContain('exactly one move must be marked *!, not 0');
    expect(say).toContain('exactly one choice is right (+)');
    expect(say).toContain('two roles have the voice noir');
    expect(say).toContain('there is no fact f9');
  });
});
