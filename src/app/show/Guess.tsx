import type { Choice } from '@shared/types';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { memo } from '../backend';
import { Qr } from '../pages/Qr';
import { Tag } from '../pages/Tag';
import type { ShowData } from './data';

const SECONDS = 30;
/** Whoever sees somebody else vote gets at least this long. */
const MORE = 10;

/** The film stands still. Everybody at the table puts their name on an answer, here or on their own phone. */
export function Guess({ data, guess, goOn }: { data: ShowData; guess: { ask: string; choices: Choice[] }; goOn(choice: number | null): void }) {
  const { board, vote, recorded, view } = data;
  const [who, setWho] = useState(0);
  const [name, setName] = useState(memo.get('name') ?? '');
  const [last, setLast] = useState<number | null>(null);
  const [mine, setMine] = useState<number | null>(null);
  const [left, setLeft] = useState(SECONDS);
  useEffect(() => {
    const timer = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(timer);
  }, []);
  // Keyboards and screen readers go on from here, not from the film behind it.
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus({ preventScroll: true }), []);
  const votes = (board?.votes ?? []).filter((v) => v.round === 'during');
  const pick = (i: number) => {
    if (who === 0 && name.trim()) memo.set('name', name.trim());
    setMine(i);
    setLast(i);
    void vote(who, name, 'during', i);
  };
  // Every vote gives the others a moment. When the time is up the film goes on, if anybody has dared and nobody is writing.
  useEffect(() => void (votes.length && setLeft((n) => Math.max(n, MORE))), [votes.length, mine]);
  const go = useRef(goOn);
  go.current = goOn;
  useEffect(() => {
    if (left > 0 || !(votes.length || mine !== null)) return;
    if (document.activeElement instanceof HTMLInputElement) return setLeft(MORE);
    go.current(last);
  }, [left, votes.length, mine, last]);
  const next = (e?: FormEvent) => {
    e?.preventDefault();
    setWho(who + 1);
    setName('');
    setMine(null);
    document.getElementById('voter')?.focus();
  };
  const address = `${location.origin}/v/${view.code}`;
  return (
    <div className="guess" ref={box} tabIndex={-1} role="dialog" aria-label="The guess">
      <h1 className="guess-ask">{guess.ask}</h1>
      <Ring left={left} />
      <div className="guess-side">
        <form onSubmit={(e) => (e.preventDefault(), (document.activeElement as HTMLElement)?.blur())}>
          <label htmlFor="voter">Who is guessing?</label>
          <input id="voter" className="field" value={name} maxLength={20} placeholder="Your name" autoComplete="off" enterKeyHint="done" onChange={(e) => setName(e.target.value)}
            onBlur={() => mine !== null && void vote(who, name, 'during', mine)} />
          {mine !== null && <button type="button" className="btn small plain" onClick={() => next()}>Next person</button>}
        </form>
        {!recorded && (
          <div className="guess-qr">
            <Qr url={address} label={`QR code for ${address}`} />
            <p><b>Guess on your own phone</b><span>{address.replace(/^https?:\/\//, '')}</span></p>
          </div>
        )}
      </div>
      <div className="guess-picks">
        {guess.choices.map((c, i) => (
          <div key={c.text}>
            <div className="guess-names" aria-live="polite">
              {votes.filter((v) => v.choice === i).slice(0, 6).map((v, k) => <Tag key={`${v.name}${k}`} name={v.name} />)}
              {votes.filter((v) => v.choice === i).length > 6 && <Tag name={`+${votes.filter((v) => v.choice === i).length - 6}`} />}
            </div>
            <button className="pick" aria-pressed={mine === i} onClick={() => pick(i)}><b>{i + 1}</b><span>{c.text}</span></button>
          </div>
        ))}
      </div>
      <button className={`btn guess-go ${left ? '' : 'now'}`} onClick={() => goOn(last)}>{votes.length || mine !== null ? 'Show us the answer' : 'Nobody dares? Go on'}</button>
    </div>
  );
}

/** Counts down, and then waits: a family is not a quiz show. */
export function Ring({ left }: { left: number }) {
  return (
    <div className="ring" style={{ '--left': left / SECONDS } as React.CSSProperties} role="timer" aria-label={left ? `${left} seconds` : 'Take your time'}>
      <span>{left || '…'}</span>
    </div>
  );
}
