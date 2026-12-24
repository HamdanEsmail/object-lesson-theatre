import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type Making, bars, changes, clock, differs, sceneOf } from './times';

const kept = JSON.parse(readFileSync('public/shows/give-me-a-break/making.json', 'utf8')) as Making;

describe('the making of a film', () => {
  it('shows seconds as a clock', () => expect([0, 9.9, 84.4, 120].map(clock)).toEqual(['0:00', '0:09', '1:24', '2:00']));

  it('joins work that overlaps, and leaves a pause a pause', () => {
    const work = (from: number, to: number) => ({ key: 'check', partner: 'Claude' as const, from, to });
    expect(bars([work(5, 8), work(0, 2), work(7, 12), work(11, 11.5)])).toEqual([{ from: 0, to: 2, many: 1 }, { from: 5, to: 12, many: 3 }]);
  });

  it('finds one scene of the play as it was written', () => {
    expect(sceneOf(kept.play, 'inside')[0]).toBe('SCENE: inside | rig=threads | strands=long plastic chains');
    expect(sceneOf(kept.play, 'inside')).toHaveLength(6);
    expect(sceneOf(kept.play, 'nowhere')).toEqual([]);
  });

  it('says which words the second look changed', () => {
    const all = changes(kept.repairs[0]!);
    expect(all.filter((c) => c.was === null).map((c) => c.now)).toEqual(["ringer (calm, to buster): And glass isn't runny. It's solid! {f7}"]);
    const [first] = all.filter((c) => c.was !== c.now);
    expect(differs(first!.was!, first!.now!)).toMatchObject({ was: 'Plastic GIVES,', now: 'A plastic cup can GIVE,', tail: ' and that can stop a crack! {f2,f3}' });
  });

  it('keeps a line that is gone', () => expect(changes('BEFORE\na: one\nb: two\nAFTER\na: one')).toEqual([{ was: 'a: one', now: 'a: one' }, { was: 'b: two', now: null }]));
});
