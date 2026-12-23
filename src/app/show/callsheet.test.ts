import type { Step } from '@shared/types';
import { describe, expect, it } from 'vitest';
import { callSheet, placesIn } from './callsheet';

const step = (key: string, a: number, b: number | null, more: Partial<Step> = {}): Step => ({ key, label: key, partner: 'Claude', startedAt: a * 1000, endedAt: b === null ? null : b * 1000, ...more });

describe('callSheet', () => {
  it('gives real seconds, and null for what is still being done', () => {
    expect(callSheet([step('gate', 0, 0.8), step('search', 1, null)], null)).toEqual([
      { key: 'gate', label: 'gate', partner: 'Claude', seconds: 0.8 },
      { key: 'search', label: 'search', partner: 'Claude', seconds: null },
    ]);
  });
  it('puts the scenes together and counts them', () => {
    const rows = callSheet([step('check-3', 0, 2), step('check-4', 1, 4), step('check-5', 2, null)], 9);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ label: 'Trying to prove it wrong: scene 3 of 9', seconds: null });
  });
  it('is done when everything is done', () => {
    expect(callSheet([step('voice-3', 0, 2), step('voice-4', 1, 4)], 2)[0]!.seconds).toBe(4);
  });
});

it('placesIn names each place once', () => {
  const read = (note: string) => step('search', 0, 1, { partner: 'Firecrawl', note });
  expect(placesIn([read('The Scientist, PLoS ONE'), read('PLoS ONE'), step('gate', 0, 1, { note: 'secret' })])).toEqual(['The Scientist', 'PLoS ONE']);
});
