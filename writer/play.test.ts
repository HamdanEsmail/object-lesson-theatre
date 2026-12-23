import { describe, expect, it } from 'vitest';
import { bathScript, bathSheet } from '../shared/examples/bath';
import { onionScript, onionSheet } from '../shared/examples/onion';
import { readScene, readScript } from '../shared/script';
import type { Thing } from '../shared/types';
import { requestOf } from './ask';
import { checkAsk, isLight, writeScene } from './check';
import { gentleScript } from './gentle';
import { stranger } from './handbook';
import { scriptAsk } from './script';

const thing = (id: string, name: string, quality: number): Thing => ({
  id, name, look: `an old ${name}`, material: 'ceramic', box: { x: 0, y: 0, w: 0.1, h: 0.1 }, outline: [], up: 0, cm: 12.4, colour: '#ffffff', quality,
});
const things = [thing('t1', 'teapot', 0.6), thing('t2', 'napkin', 0.9)];
const all = (ask: { user: { type: string; text?: string }[] }) => ask.user.map((p) => p.text ?? '').join('\n');

describe('writeScene', () => {
  it.each([['bath', bathScript], ['onion', onionScript], ['gentle', gentleScript]])('and readScene agree on every scene of %s', (_, text) => {
    const { script } = readScript(text);
    const written = script.scenes.filter((s) => s.n === 0 || s.n > 2);
    expect(written).toHaveLength(script.header.plan.length);
    for (const scene of written) {
      const back = readScene(script.header, scene.n, writeScene(scene));
      expect(back.problems).toEqual([]);
      expect(back.scene).toEqual(scene);
    }
  });
});

describe('scriptAsk', () => {
  const wish = { sheet: bathSheet, things, kind: 'detective' as const, seed: 12 };

  it('carries the things, the facts, the vote, the secret words and the rules', () => {
    const ask = scriptAsk(wish);
    const user = all(ask);
    for (const t of things) expect(user).toContain(`${t.id} = ${t.name}: ${t.look}`);
    expect(user.indexOf('t2 = napkin')).toBeLessThan(user.indexOf('t1 = teapot'));
    for (const f of bathSheet.facts) expect(user).toContain(`${f.id} (${f.kind}): ${f.say}`);
    for (const c of bathSheet.choices) expect(user).toContain(c.text);
    expect(user.indexOf(bathSheet.choices[0]!.text)).toBeLessThan(user.indexOf(bathSheet.choices[2]!.text));
    expect(user).toContain(bathSheet.secret.join(', '));
    // Once on the sheet, and once more in the last lines.
    expect(user.split(bathSheet.secret.join(', '))).toHaveLength(3);
    expect(user).toContain(bathSheet.tryIt);
    expect(ask.system).toContain('The mechanism is the plot');
    // Nothing of this visitor may stand in the part that is kept for all.
    expect(ask.system).not.toContain('an old napkin');
  });

  it('warns of actors whom nobody recognises, but not of those with another word for the same thing', () => {
    const alone = (sees: string) => all(scriptAsk({ ...wish, things: [{ ...thing('t4', 'black mouse', 0.8), alone: sees }] }));
    expect(alone('potato')).toMatch(/t4 = black mouse.*a stranger sees: potato/);
    expect(alone('potato')).toContain('a small part or none');
    expect(alone('black potato')).toContain('a stranger sees: black potato');
    expect(alone('computer mouse')).not.toMatch(/stranger sees|small part or none/);
  });

  it('says what is used up, and lets the stranger of the vote be right only now and then', () => {
    expect(all(scriptAsk({ ...wish, used: ['The Fall Guy', 'Rocco'] }))).toContain('take others: The Fall Guy, Rocco.');
    expect(all(scriptAsk(wish))).not.toContain('last films');
    const right = Array.from({ length: 1000 }, (_, i) => stranger(i * 7919)).filter((s) => s.endsWith('for the right choice.'));
    expect(right.length).toBeGreaterThan(150);
    expect(right.length).toBeLessThan(250);
  });

  it('keeps the handbook for an hour only when films are made one after the other', () => {
    expect(requestOf(scriptAsk({ ...wish, often: true })).system[0]).toMatchObject({ cache_control: { ttl: '1h' } });
    expect(requestOf(scriptAsk(wish)).system[0]).not.toHaveProperty('cache_control');
  });

  it('asks for the whole play again with everything that was wrong', () => {
    const user = all(scriptAsk({ ...wish, again: { text: bathScript, problems: [{ level: 'broken', where: 'cast', say: 'two roles have the voice noir' }] } }));
    expect(user).toContain('- cast: two roles have the voice noir');
    expect(user).toContain('TITLE: The Big Soak');
  });

  it('has no vote, no thunder and no ideas for a serious question', () => {
    const ask = scriptAsk({ ...wish, sheet: { ...bathSheet, tone: 'gentle', choices: [], secret: [], ask: '' } });
    expect(all(ask)).not.toMatch(/The vote|Secret until|Nowhere in the header|script department/);
    expect(ask.system).toContain('quiet conversation');
  });

  it('reads the play from its title on, and refuses an answer without one', () => {
    const { read } = scriptAsk(wish);
    expect(read(`Here it is:\n\n${bathScript}`)).toBe(bathScript);
    expect(() => read('I would rather not.')).toThrow('script');
  });
});

describe('checkAsk', () => {
  const { script } = readScript(onionScript);
  const scenes = script.scenes.filter((s) => s.n === 0 || s.n > 2);
  const at = (piece: string) => scenes.findIndex((s) => s.piece === piece);
  const ask = (piece: string, say?: string) =>
    checkAsk(scenes[at(piece)]!, scenes.slice(0, at(piece)), script.header, onionSheet, say ? [{ level: 'broken', where: 'scene', say }, { level: 'dropped', where: 'scene', say: 'a small thing' }, { level: 'broken', where: 'scene', say: 'the plan has no button here', elsewhere: true }] : []);

  it('gets the scene, what came before, the quotes and what the program found', () => {
    const user = all(ask('proof', 'too long'));
    expect(user).toContain(writeScene(scenes[at('proof')]!));
    expect(user).toContain(writeScene(scenes[at('meet')]!));
    expect(user).not.toContain('SCENE: button');
    expect(user).toContain(onionSheet.facts[3]!.quote);
    expect(user).toContain('too long');
    expect(user).not.toMatch(/a small thing|the plan has no/);
    expect(user).toContain('The vote is over.');
    expect(all(ask('meet'))).toContain('The vote comes later.');
  });

  it('has the same beginning for every scene of a show, so that it is cached', () => {
    expect(ask('meet').system).toBe(ask('truth').system);
    expect(ask('meet').user[0]).toEqual(ask('truth').user[0]);
  });

  it('thinks longer about scenes that explain, and gives a scene without a fact to the small model', () => {
    expect(ask('inside')).toMatchObject({ model: 'claude-sonnet-5-6', effort: 'medium' });
    expect(ask('guess')).toMatchObject({ model: 'claude-sonnet-5-6', effort: 'low' });
    expect(['entrance', 'meet', 'button'].map((p) => isLight(scenes[at(p)]!, []))).toEqual([true, false, false]);
    expect(isLight(scenes[at('entrance')]!, [{ level: 'broken', where: 'scene', say: 'too long' }])).toBe(false);
    expect(checkAsk(scenes[at('entrance')]!, [], script.header, onionSheet, [], true).model).toBe('claude-haiku-5-5');
    expect(ask('entrance').model).toBe('claude-sonnet-5-6');
  });

  it('reads FINE, or exactly one scene', () => {
    const { read } = ask('meet');
    expect(read('FINE')).toEqual({ fine: true });
    expect(read(' **FINE.** ')).toEqual({ fine: true });
    expect(read(writeScene(scenes[at('meet')]!))).toEqual({ fine: true });
    const scene = `${writeScene(scenes[at('meet')]!)}\nmama (angry): No!`;
    expect(read(scene)).toEqual({ fine: false, text: scene });
    expect(read(`The order is wrong.\n\n\`\`\`\n${scene}\n\`\`\`\nI changed line two.`)).toEqual({ fine: false, text: scene });
    expect(read(`${scene}\n\nSCENE: button\nmama (angry): No!`)).toEqual({ fine: false, text: scene });
    expect(() => read('Hm.')).toThrow('check');
  });
});
