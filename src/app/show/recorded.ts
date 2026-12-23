import type { ReadyScene, ShowView } from '@shared/types';
import { useEffect, useState } from 'react';
import { ownTable } from '../table';
import type { ShowData } from './data';
import { useOwnEvening } from './own';

/** Shows that are always there: they need no workshop, no writer and no connection to the house. */
export const RECORDED = {
  'the-big-soak': { kind: 'detective', title: 'The Big Soak', question: 'Why do my fingers go wrinkly in the bath?', load: () => import('@shared/examples/bath').then((m) => [m.bathScript, m.bathSheet] as const) },
  'toxic-love': { kind: 'soap', title: 'Toxic Love', question: 'Why do onions make me cry?', load: () => import('@shared/examples/onion').then((m) => [m.onionScript, m.onionSheet] as const) },
} as const;
export type RecordedId = keyof typeof RECORDED;
export const isRecorded = (code: string): code is RecordedId => code in RECORDED;

/** A recorded show in the same shape as a live one. */
export function useRecordedShow(id: RecordedId): ShowData | undefined {
  const [show, setShow] = useState<{ view: ShowView; scenes: ReadyScene[] } | undefined>();
  useEffect(() => void open(id).then(setShow), [id]);
  return useOwnEvening(show?.view ?? null, show?.scenes ?? [], show?.view.programme ?? null) ?? undefined;
}

async function open(id: RecordedId) {
  const { kind, load } = RECORDED[id];
  const [[text, sheet], table, { isMove, lastScene, readScript }] = await Promise.all([load(), ownTable(), import('@shared/script')]);
  const { header, scenes } = readScript(text).script;
  const say = new Map(sheet.facts.map((f) => [f.id, f]));
  const view: ShowView = {
    code: id, kind, tone: sheet.tone, question: sheet.question, status: 'done', mark: 'before', yours: false,
    photo: { id: `table:${table.id}`, status: 'ready', photoUrl: `/tables/${table.id}/photo.jpg`, emptyUrl: `/tables/${table.id}/empty.jpg`, width: table.width, height: table.height, things: table.things, steps: [] },
    grumbles: [], ask: sheet.ask, choices: sheet.choices.map(({ text: t }) => ({ text: t })), header, last: lastScene(header), hint: null,
    programme: {
      answer: sheet.answer, facts: sheet.facts, sources: sheet.sources, doubt: sheet.doubt?.text ?? null, tryIt: sheet.tryIt, right: sheet.choices.findIndex((c) => c.right),
      why: sheet.choices.map((c) => c.why), steps: sheet.chain.flatMap((f) => say.get(f)?.say ?? []),
    },
    steps: [], cost: null, keep: true,
  };
  const ready = scenes.map((scene): ReadyScene => ({
    ...scene, clips: [], drawn: [],
    pins: scene.beats.flatMap((b) => {
      const f = isMove(b) && b.verb === 'pin' ? say.get(b.args[0] ?? '') : undefined;
      return f ? [{ fact: f.id, quote: f.quote, site: sheet.sources[f.source]!.site }] : [];
    }),
  }));
  return { view, scenes: ready };
}
