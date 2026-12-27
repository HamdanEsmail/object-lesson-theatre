import type { FilmKind } from '@shared/words';
import type { ReadyScene, ShowView } from '@shared/types';
import { useEffect, useState } from 'react';
import { media, withMedia } from '../../media';
import { ownTable } from '../table';
import type { ShowData } from './data';
import { useOwnEvening } from './own';

/** Films that the app made itself, from one photo and one question, kept with their voices by `tools/record.mjs`. */
export const KEPT = {
  'the-fall-guy': { kind: 'detective', title: 'The Fall Guy', question: 'Why does toast always fall butter side down?' },
  'the-way-you-look-tonight': { kind: 'soap', title: 'The Way You Look Tonight', question: 'Why does the moon change its shape?' },
  'is-this-seat-taken': { kind: 'detective', title: 'Is This Seat Taken?', question: 'Why does coffee keep people awake?' },
  'give-me-a-break': { kind: 'detective', title: 'Give Me a Break', question: 'Why does a glass break but a plastic cup doesn’t?' },
  'made-from-scratch': { kind: 'soap', title: 'Made from Scratch', question: 'Why do onions make us cry but not carrots?' },
  'easy-come-easy-go': { kind: 'detective', title: 'Easy Come, Easy Go', question: 'Why does bread go hard when it gets old, but biscuits go soft?' },
  'there-goes-the-neighbourhood': { kind: 'detective', title: 'There Goes the Neighbourhood', question: 'Why do bananas turn black in the fridge but lemons don’t?' },
  'the-songs-that-stay': { kind: 'soap', title: 'The Songs That Stay', question: 'Why does Grandpa forget my name but still know all his old songs?', quiet: true },
} as const satisfies Record<string, { kind: FilmKind; title: string; question: string; quiet?: true }>;
/** The two plays that people wrote as models for the writer. They have no voices, only words, and stand on no poster. */
const MODELS = {
  'the-big-soak': { kind: 'detective', load: () => import('@shared/examples/bath').then((m) => [m.bathScript, m.bathSheet] as const) },
  'toxic-love': { kind: 'soap', load: () => import('@shared/examples/onion').then((m) => [m.onionScript, m.onionSheet] as const) },
} as const;
export type RecordedId = keyof typeof KEPT | keyof typeof MODELS;
export const isRecorded = (code: string): code is RecordedId => code in KEPT || code in MODELS;

/** A recorded show in the same shape as a live one. */
export function useRecordedShow(id: RecordedId, together: boolean): ShowData | undefined {
  const [show, setShow] = useState<Whole>();
  useEffect(() => void open(id).then(setShow), [id]);
  return useOwnEvening(show?.view ?? null, show?.scenes ?? [], show?.view.programme ?? null, together) ?? undefined;
}

interface Whole {
  view: ShowView;
  scenes: ReadyScene[];
}
const open = (id: RecordedId): Promise<Whole> => (id in MODELS ? model(id as keyof typeof MODELS) : fetch(`/shows/${id}/show.json`).then((r) => r.text()).then((t) => withMedia<Whole>(t)));

async function model(id: keyof typeof MODELS): Promise<Whole> {
  const { kind, load } = MODELS[id];
  const [[text, sheet], table, { lastScene, readScript }, { pinsIn }, { programmeOf }] = await Promise.all([load(), ownTable(), import('@shared/script'), import('@shared/pins'), import('@shared/programme')]);
  const { header, scenes } = readScript(text).script;
  const view: ShowView = {
    code: id, kind, tone: sheet.tone, question: sheet.question, status: 'done', mark: 'before', yours: false,
    photo: { id: `table:${table.id}`, status: 'ready', photoUrl: media(`/tables/${table.id}/photo.jpg`), emptyUrl: media(`/tables/${table.id}/empty.jpg`), width: table.width, height: table.height, things: table.things, steps: [] },
    grumbles: [], ask: sheet.ask, choices: sheet.choices.map(({ text: t }) => ({ text: t })), header, last: lastScene(header), hint: null,
    programme: programmeOf(sheet),
    steps: [], cost: null, keep: true,
  };
  const ready = scenes.map((scene): ReadyScene => ({
    ...scene, clips: [], drawn: [],
    pins: pinsIn(scene, sheet),
  }));
  return { view, scenes: ready };
}
