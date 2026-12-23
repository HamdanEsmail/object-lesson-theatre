import type { Thing } from '@shared/types';
import { describe, expect, it } from 'vitest';
import { remarkAt } from './gossip';

const things = ['t1', 't2', 't3'].map((id) => ({ id }) as Thing);
const grumbles = [{ thing: 't2', text: 'Hm.', mood: 'grumpy' as const }, { thing: 'gone', text: 'Never heard', mood: 'sad' as const }];

describe('remarkAt', () => {
  it('begins with the remarks that were written for this question, and only by things that are there', () => {
    expect(remarkAt(0, { grumbles, tone: 'playful', kind: 'soap' }, things)?.text).toBe('Hm.');
    expect(remarkAt(1, { grumbles, tone: 'playful', kind: 'soap' }, things)?.text).not.toBe('Never heard');
  });
  it('never runs out for a playful question', () => {
    for (let n = 0; n < 60; n++) expect(remarkAt(n, { grumbles: [], tone: 'playful', kind: 'detective' }, things)).not.toBeNull();
  });
  it('makes no jokes about a serious question and then is quiet', () => {
    const said = Array.from({ length: 10 }, (_, n) => remarkAt(n, { grumbles: [], tone: 'gentle', kind: 'soap' }, things));
    expect(said.filter(Boolean).every((r) => r!.mood === 'calm')).toBe(true);
    expect(said.at(-1)).toBeNull();
  });
  it('is silent at an empty table', () => {
    expect(remarkAt(0, { grumbles: [], tone: 'playful', kind: 'soap' }, [])).toBeNull();
  });
});
