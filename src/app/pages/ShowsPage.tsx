import { FILMS } from '@shared/words';
import { useEffect } from 'react';
import { RECORDED } from '../show/recorded';
import { linkTo } from '../route';
import '../style/shows.css';

/** Shows that start at once. */
export default function ShowsPage() {
  useEffect(() => void (document.title = 'Shows. Object Lesson'), []);
  return (
    <main className="page velvet">
      <header className="bar"><a className="logo" {...linkTo('/')}>Object Lesson</a></header>
      <div className="wrap wide shows">
        <h1>Now showing</h1>
        <p>Two shows from our breakfast table. They start at once.</p>
        <ul>
          {Object.entries(RECORDED).map(([id, { kind, title, question }]) => (
            <li key={id}>
              <a className="poster" {...linkTo(`/s/${id}`)}>
                <img src={`/pictures/film-${kind}.webp`} alt="" />
                <span className="poster-title">{title}</span>
                <span className="cray">{question}</span>
                <span className="poster-kind">{FILMS[kind].ticket}</span>
              </a>
            </li>
          ))}
        </ul>
        <a className="btn" {...linkTo('/new')}>Make one from your own table</a>
      </div>
    </main>
  );
}
