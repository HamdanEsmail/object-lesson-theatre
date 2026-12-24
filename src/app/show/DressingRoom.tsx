import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Theatre } from '../../stage/api';
import { memo } from '../backend';
import { desk } from '../desk';
import { VoteAddress, VoteCode } from '../pages/Qr';
import { CallSheet } from './CallSheet';
import { callSheet, placesIn } from './callsheet';
import type { ShowData } from './data';
import { type Remark, remarkAt, tickled } from './gossip';
import { Mirror } from './Mirror';

const SPEAK = 3400, BREATHE = 900, COUNT = 8;

interface Props {
  data: ShowData;
  /** Once the table is laid. */
  stage: Theatre | null;
  ready: boolean;
  touched: { thing: string } | null;
  raise(): void;
}

/** A minute behind the stage. Everything the backend tells becomes something to look at. */
export function DressingRoom({ data, stage, ready, touched, raise }: Props) {
  const { view, together } = data, kept = data.recorded || together;
  const { photo } = view;
  const steps = [...photo.steps, ...view.steps];
  const places = placesIn(steps);
  // A finished film was picked with a tap, and that was enough. One's own play gets a drum roll.
  const left = useCountdown(ready && !together && desk.state() === 'on', kept ? 0 : COUNT);
  useEffect(() => void (left === 0 && raise()), [left, raise]);

  return (
    <>
      <div className="over-table">
        {!stage && photo.photoUrl && (
          <>
            <img className="sleeping" src={photo.photoUrl} alt="Your table, still asleep" />
            <p className="zzz" aria-hidden="true"><i>Z</i><i>z</i><i>z</i></p>
            {photo.status === 'cutting' && <div className="scan" aria-hidden="true">✂</div>}
          </>
        )}
        <Bubble view={view} stage={stage} touched={touched} />
        <ul className="found" aria-label="Pages that were read">
          {places.slice(-4).map((p, i) => <li key={p} style={{ rotate: `${[-4, 3, -2, 4][i % 4]}deg` }}><span>We read</span><b>{p}</b></li>)}
        </ul>
      </div>
      <div className={`behind wrap ${kept ? 'is-kept' : ''}`}>
        <p className="cray asked">{view.question}</p>
        {!ready && <h1 className="unseen">The dressing room</h1>}
        {together && <Seats data={data} />}
        {!kept && <FirstGuess data={data} />}
        <Mirror view={view} />
        {!kept && <CallSheet rows={callSheet(steps, view.last)} begun={steps.length > 0} />}
        {ready && left !== 0 && (
          <section className="curtain-up">
            <div role="status"><h1>{view.header?.title ?? 'Everybody is dressed.'}</h1></div>
            <button className="btn" onClick={raise}>Raise the curtain{left !== null && left > 0 && <i key={left} aria-hidden="true">{left}</i>}</button>
          </section>
        )}
      </div>
    </>
  );
}

/** Everybody votes: the code hangs on the wall until all have found their seats. */
function Seats({ data: { poll, board } }: { data: ShowData }) {
  if (!poll) return null;
  const here = board?.thinking ?? 0, guesses = (board?.votes ?? []).filter((v) => v.round === 'before').length;
  return (
    <section className="seats paper">
      <VoteCode poll={poll} />
      <div>
        <h2>Everybody votes</h2>
        <p>Point your phone’s camera at the code, or open <b><VoteAddress poll={poll} /></b></p>
        <p className="seats-here" role="status">{here ? `${here} ${here === 1 ? 'phone is' : 'phones are'} here${guesses ? `, ${guesses} ${guesses === 1 ? 'has' : 'have'} guessed already` : ''}` : 'Nobody is here yet'}</p>
      </div>
    </section>
  );
}

function useCountdown(on: boolean, from: number): number | null {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (!on) return setLeft(null);
    setLeft(from);
    const timer = setInterval(() => setLeft((n) => Math.max(0, (n ?? from) - 1)), 1000);
    return () => clearInterval(timer);
  }, [on, from]);
  return left;
}

/** Wakes them one after the other, then lets them talk. The bubble follows the head of whoever speaks. */
function Bubble({ view, stage, touched }: { view: ShowData['view']; stage: Theatre | null; touched: { thing: string } | null }) {
  const [remark, setRemark] = useState<Remark | null>(null);
  const [at, setAt] = useState<[number, number]>([0.5, 0.4]);
  const now = useRef(view);
  now.current = view;
  const pokes = useRef(0), spoken = useRef(0), quietUntil = useRef(0);

  useEffect(() => {
    if (!stage) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (ms: number, f: () => void) => void timers.push(setTimeout(f, ms));
    const { things } = now.current.photo;
    things.forEach((t, i) => later(500 + i * 650, () => stage.wake(t.id)));
    const next = () => {
      if (performance.now() < quietUntil.current) return later(500, next);
      // Not every evening begins with the same joke.
      const r = remarkAt(spoken.current, now.current, now.current.photo.things, now.current.code.length + now.current.code.charCodeAt(0));
      if (!r) return later(2000, next);
      spoken.current++;
      stage.act(r.thing, r.mood, SPEAK / 1000);
      const head = stage.where(r.thing);
      stage.lookAt(head && spoken.current % 3 ? head : 'you');
      setRemark(r);
      later(SPEAK, () => (setRemark((old) => (old === r ? null : old)), later(BREATHE, next)));
    };
    later(1500 + Math.min(4, things.length) * 500, next);
    return () => timers.forEach(clearTimeout);
  }, [stage]);

  useEffect(() => {
    if (!stage || !touched) return;
    const r = tickled(pokes.current++, touched.thing);
    quietUntil.current = performance.now() + 2600;
    stage.act(r.thing, r.mood, 2.4);
    stage.lookAt('you');
    setRemark(r);
    const timer = setTimeout(() => setRemark((old) => (old === r ? null : old)), 2500);
    return () => clearTimeout(timer);
  }, [touched, stage]);

  // Before the first paint, so that a bubble never flies in from the last speaker.
  useLayoutEffect(() => {
    if (!remark || !stage) return;
    const follow = () => setAt((old) => stage.where(remark.thing) ?? old);
    follow();
    const timer = setInterval(follow, 120);
    return () => clearInterval(timer);
  }, [remark, stage]);

  const name = remark && view.photo.things.find((t) => t.id === remark.thing)?.name;
  // Above the head, but not where that leaves the picture, and not from the front row over the faces of the row behind.
  const [x, y] = at, front = y > 0.46, under = front || y < 0.24;
  return (
    <div className="talk" aria-live="polite">
      {remark && (
        <p key={remark.text} className={`bubble ${under ? 'under' : ''}`} style={{ left: `${x * 100}%`, top: `${(y + (front ? 0.17 : under ? 0.1 : -0.09)) * 100}%`, '--lean': `${-100 * x}%` } as React.CSSProperties}>
          <span className="unseen">The {name} says: </span>{remark.text}
        </p>
      )}
    </div>
  );
}

/** What does the visitor think before anybody has explained anything? */
function FirstGuess({ data: { view, board, vote } }: { data: ShowData }) {
  const [mine, setMine] = useState<number | null>(null);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (mine === null) return;
    // Makes room for the mirror as soon as the visitor has made up their mind.
    const timer = setTimeout(() => setSettled(true), 1400);
    return () => clearTimeout(timer);
  }, [mine]);
  if (!view.ask || view.choices.length < 2 || view.tone === 'gentle') return null;
  const pick = (i: number) => {
    setMine(i);
    void vote(0, memo.get('name') ?? '', 'before', i);
  };
  const others = (board?.votes ?? []).filter((v) => v.round === 'before').length - (mine === null ? 0 : 1);
  return (
    <section className="first-guess">
      <h2>{settled ? 'You think:' : 'While we dress: what do you think?'}</h2>
      {!settled && <p>{view.ask}</p>}
      {view.choices.map((c, i) => (!settled || i === mine) && (
        <button key={c.text} className="pick" aria-pressed={mine === i} onClick={() => (settled ? setSettled(false) : pick(i))}><b>{i + 1}</b><span>{c.text}</span>{settled && <small>Change</small>}</button>
      ))}
      <p role="status">{mine !== null && `Good. Nobody tells you yet.${others > 0 ? ` ${others} more ${others === 1 ? 'guess' : 'guesses'} are in.` : ''}`}</p>
    </section>
  );
}
