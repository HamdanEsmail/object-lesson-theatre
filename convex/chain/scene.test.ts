import { describe, expect, it } from 'vitest';
import type { Header, Scene } from '../../shared/types';
import { papersIn } from './scene';

const role = (id: string, body: string) => ({ id, name: id, body, voice: 'brass', part: '', intro: '', wears: [] });
const header = {
  cast: [role('spoon', 't1'), role('rusty', 'paper:nail')],
  papers: [{ id: 'nail', label: 'iron nail' }, { id: 'fan', label: 'fan' }, { id: 'cable', label: 'cable' }],
  set: { place: 'kitchen', props: ['cable'] },
} as unknown as Header;
const scene = (over: object) => ({ n: 3, piece: 'meet', opts: {}, beats: [], ...over }) as unknown as Scene;

describe('the drawings a scene waits for', () => {
  it('are, under the title, the whole cast and what stands on the stage', () => {
    expect(papersIn(scene({ n: 1, piece: 'title' }), header)).toEqual(['nail', 'cable']);
  });
  it('are otherwise only those that are seen in it', () => {
    expect(papersIn(scene({ beats: [{ k: 'move', verb: 'show', args: ['fan'] }] }), header)).toEqual(['fan']);
    expect(papersIn(scene({ beats: [{ k: 'line', who: 'rusty', text: 'Who, me?' }] }), header)).toEqual(['nail']);
    expect(papersIn(scene({}), header)).toEqual([]);
  });
});
