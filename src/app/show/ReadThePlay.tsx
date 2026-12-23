import { isLine } from '@shared/script';
import { useState } from 'react';
import { linkTo } from '../route';
import type { ShowData } from './data';

/** For browsers without 3D: the same play, to be read aloud with parts. */
export function ReadThePlay({ data, done }: { data: ShowData; done(): void }) {
  const { view, scenes } = data;
  const [voted, setVoted] = useState<number | null>(null);
  const names = new Map(view.header?.cast.map((r) => [r.id, r.name]));
  const played = scenes.filter((s) => !s.skip && s.beats.some(isLine)).sort((a, b) => a.n - b.n);
  const vote = scenes.find((s) => s.choices?.length);
  const open = played.filter((s) => voted !== null || !vote || s.n < vote.n);
  return (
    <main className="page velvet">
      <header className="bar"><a className="logo" {...linkTo('/')}>Object Lesson</a></header>
      <div className="wrap read">
        <h1>{view.header?.title ?? 'Your play is being written'}</h1>
        <p>This browser cannot show our 3D stage. So here is the play on paper. Give everybody a part and read it aloud.</p>
        {open.map((s) => (
          <section key={s.n} className="paper">
            {s.beats.filter(isLine).map((b, i) => <p key={i}><b>{b.who === 'narrator' ? 'Narrator' : (names.get(b.who) ?? b.who)}</b> {b.text}</p>)}
          </section>
        ))}
        {vote?.choices && voted === null && (
          <section>
            <h2>{vote.opts.ask ?? view.ask}</h2>
            {vote.choices.map((c, i) => <button key={c.text} className="pick" onClick={() => setVoted(i)}><b>{i + 1}</b><span>{c.text}</span></button>)}
          </section>
        )}
        {view.status === 'done' && (voted !== null || !vote) && <button className="btn" onClick={done}>Read the programme</button>}
        {view.status !== 'done' && <p role="status">The next scene is still being written.</p>}
      </div>
    </main>
  );
}
