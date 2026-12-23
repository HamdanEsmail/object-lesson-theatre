import type { FilmKind } from '@shared/types';
import { useMutation, useQuery } from 'convex/react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { api, device, memo } from '../backend';
import { desk } from '../desk';
import { report, sentenceOf } from '../errors';
import { go, linkTo } from '../route';
import { packedQuestion, unpack } from '../table';
import { ClosedDoor } from './ClosedDoor';
import { FilmTickets } from './FilmTickets';
import { QuestionBox } from './QuestionBox';
import { ChooseTable, TablePhoto } from './TablePhoto';
import { useTable } from './useTable';
import '../style/new.css';

/** One photo, one question, one film. */
export default function NewPage() {
  const house = useQuery(api.house.status, { device });
  const warm = useMutation(api.house.warm), ask = useMutation(api.shows.ask);
  const { table, take, reuse, useOurs, clear, leaveOut } = useTable();
  const [question, setQuestion] = useState(packedQuestion);
  const [kind, setKind] = useState<FilmKind>(memo.get('kind') === 'soap' ? 'soap' : 'detective');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const oops = useRef<HTMLDivElement>(null);

  useEffect(() => void (document.title = 'Your question. Object Lesson'), []);
  const open = house?.open;
  useEffect(() => {
    if (!open) return;
    // Not before the door is open: nobody should lose their photo at the door.
    const { file, photo, ours } = unpack();
    if (file) void take(file);
    else if (photo) reuse(photo);
    else if (ours) useOurs();
    void warm({ device }).catch(report);
    // While the visitor types, the theatre is carried in.
    void import('../show/ShowPage').then(() => import('../../stage')).catch(() => {});
  }, [open, warm, take, reuse, useOurs]);
  useEffect(() => oops.current?.scrollIntoView({ block: 'center' }), [problem]);

  const raise = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (question.trim().length < 4) {
      setProblem('Ask the table something first. Any why or how will do.');
      return document.getElementById('question')?.focus();
    }
    if (!table?.ask) return setProblem(table?.problem ?? 'The photo is still on its way. One moment.');
    void desk.unlock(); // still inside the tap: phones allow sound only now
    setBusy(true);
    setProblem(null);
    memo.set('kind', kind);
    try {
      const answer = await ask({ device, ...table.ask, question, kind });
      if ('code' in answer) return go(`/s/${answer.code}`);
      setProblem(answer.no.say);
    } catch (error) {
      report(error);
      setProblem(sentenceOf(error, 'The question did not get through. Look at your connection and try again.'));
    }
    setBusy(false);
  };

  return (
    <main className={`page velvet new ${table ? 'has-table' : ''}`}>
      <header className="bar"><a className="logo" {...linkTo('/')}>Object Lesson</a></header>
      {house && !house.open ? (
        <ClosedDoor say={house.say} />
      ) : (
        <div className="new-both">
          {table ? <TablePhoto table={table} again={clear} leaveOut={leaveOut} useOurs={useOurs} /> : <ChooseTable take={take} useOurs={useOurs} />}
          {table && table.state !== 'failed' && (
            <form className="wrap new-form" onSubmit={raise}>
              <QuestionBox value={question} set={(q) => (setQuestion(q), setProblem(null))} />
              <FilmTickets kind={kind} set={setKind} />
              <div ref={oops} role="alert">{problem && <p className="oops">{problem}</p>}</div>
              <button className="btn" aria-disabled={busy || table.state === 'sending'}>
                {busy ? 'Waking everybody up' : table.state === 'sending' ? 'Sending your photo' : 'Raise the curtain'}
              </button>
              {house && house.left.you < 3 && <p className="new-left">{house.left.you === 1 ? 'This is your last new show for today.' : `You have ${house.left.you} new shows today.`}</p>}
            </form>
          )}
        </div>
      )}
    </main>
  );
}
