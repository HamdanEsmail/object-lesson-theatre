import type { Board, Mark, ReadyScene, Round, ShowView } from '@shared/types';
import { useEffect, useState } from 'react';
import { ownTable } from '../table';
import type { ShowData } from './data';

/** Shows that are always there: they need no workshop, no writer and no connection to the house. */
export const RECORDED = {
  'the-big-soak': { kind: 'detective', title: 'The Big Soak', question: 'Why do my fingers go wrinkly in the bath?', load: () => import('@shared/examples/bath').then((m) => [m.bathScript, m.bathSheet] as const) },
  'toxic-love': { kind: 'soap', title: 'Toxic Love', question: 'Why do onions make me cry?', load: () => import('@shared/examples/onion').then((m) => [m.onionScript, m.onionSheet] as const) },
} as const;
export type RecordedId = keyof typeof RECORDED;
export const isRecorded = (code: string): code is RecordedId => code in RECORDED;

/** A recorded show in the same shape as a live one. The votes stay on this phone. */
export function useRecordedShow(id: RecordedId): ShowData | undefined {
  const [show, setShow] = useState<{ view: ShowView; scenes: ReadyScene[]; right: number } | undefined>();
  const [mark, setMark] = useState<Mark>('before');
  const [votes, setVotes] = useState<(Board['votes'][number] & { who: number })[]>([]);
  useEffect(() => void open(id).then(setShow), [id]);
  if (!show) return undefined;
  const over = mark === 'revealed' || mark === 'finished';
  const view = { ...show.view, mark, programme: mark === 'finished' ? show.view.programme : null };
  return {
    view, scenes: show.scenes, recorded: true, mark: setMark,
    board: { question: view.question, ask: view.ask, choices: view.choices, mark, right: over ? show.right : null, votes },
    async vote(who: number, name: string, round: Round, choice: number) {
      setVotes((all) => [...all.filter((v) => v.who !== who || v.round !== round), { who, name: name.trim() || 'Somebody', round, choice }]);
      return true;
    },
    async keep() {},
  };
}

async function open(id: RecordedId) {
  const { kind, load } = RECORDED[id];
  const [[text, sheet], table, { isMove, lastScene, readScript }] = await Promise.all([load(), ownTable(), import('@shared/script')]);
  const { header, scenes } = readScript(text).script;
  const say = new Map(sheet.facts.map((f) => [f.id, f]));
  const right = sheet.choices.findIndex((c) => c.right);
  const view: ShowView = {
    code: id, kind, tone: sheet.tone, question: sheet.question, status: 'done', mark: 'before', yours: true,
    photo: { id: `table:${table.id}`, status: 'ready', photoUrl: `/tables/${table.id}/photo.jpg`, emptyUrl: `/tables/${table.id}/empty.jpg`, width: table.width, height: table.height, things: table.things, steps: [] },
    grumbles: [], ask: sheet.ask, choices: sheet.choices.map(({ text: t }) => ({ text: t })), header, last: lastScene(header), hint: null,
    programme: {
      answer: sheet.answer, facts: sheet.facts, sources: sheet.sources, doubt: sheet.doubt?.text ?? null, tryIt: sheet.tryIt, right,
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
  return { view, scenes: ready, right };
}
