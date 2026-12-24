import { FILMS } from '@shared/words';
import { useEffect } from 'react';
import { KEPT } from '../show/recorded';
import { filmLink } from '../desk';
import { linkTo } from '../route';
import '../style/shows.css';

const BY_HAND = [
  ['The Way You Look Tonight', 'the dark part of the thin Moon is painted darker, one sentence is cut, and the programme says why 27 days and 29 and a half are both right.'],
  ['Is This Seat Taken?', 'the scene inside plays on another paper model: caffeine takes the seat of the sleepy stuff, where before it plugged a pipe. Two sentences are cut.'],
  ['The Fall Guy', 'the scene inside plays on another paper model: a fall from the table instead of two parts that fit together.'],
  ['Give Me a Break', 'the stamp says “NO GIVE”. It said “IT GAVE WAY”, the opposite of the answer. The question above the vote got its missing verb.'],
  ['Made from Scratch', 'the juice splashes when somebody says so.'],
] as const;

/** Shows that start at once. */
export default function ShowsPage() {
  useEffect(() => void (document.title = 'Shows. Object Lesson'), []);
  return (
    <main className="page velvet">
      <header className="bar"><a className="logo" {...linkTo('/')}>Object Lesson</a></header>
      <div className="wrap wide shows">
        <h1>Now showing</h1>
        <p>The app made these films itself, each from one photo and one question, usually within 60 to 90 seconds. They start at once.</p>
        <ul>
          {Object.entries(KEPT).map(([id, { kind, title, question, ...more }]) => (
            <li key={id}>
              <a className="poster" {...filmLink(id)}>
                <img src={`/shows/${id}/poster.webp`} alt="" width="800" height="475" loading="lazy" />
                <span className="poster-title">{title}</span>
                <span className="cray">{question}</span>
                <span className="poster-kind">{'quiet' in more ? 'A quiet film, without a vote' : FILMS[kind].ticket}</span>
              </a>
            </li>
          ))}
        </ul>
        <details className="by-hand">
          <summary className="lk">What we changed by hand</summary>
          <p>After strict critics had seen the films, we touched five of the seven. No spoken word was changed; three sentences were cut because the next scene says the same.</p>
          <ul>{BY_HAND.map(([title, what]) => <li key={title}><b>{title}:</b> {what}</li>)}</ul>
        </details>
        <p className="small">The photos are free ones from public collections. No visitor’s table is ever shown here.</p>
        <a className="btn" {...linkTo('/new')}>Make one from your own table</a>
      </div>
    </main>
  );
}
