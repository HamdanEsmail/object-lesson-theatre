import type { Caption } from '../../stage/api';
import type { Choice, PieceId } from '@shared/types';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { desk } from '../desk';
import { report } from '../errors';
import { linkTo } from '../route';
import { tableOf } from '../table';
import type { ShowData } from './data';
import { Audience } from './Audience';
import { DressingRoom } from './DressingRoom';
import { Guess } from './Guess';
import { type Poster, posterOf } from './poster';
import { Programme } from './Programme';
import { ReadThePlay } from './ReadThePlay';
import { useAwake, useTheatre } from './useTheatre';

type Phase = 'dressing' | 'film' | 'programme';

/** Keeps one theatre through the whole evening: the table of the dressing room is the first picture of the film. */
export function Evening({ data }: { data: ShowData }) {
  const { view, scenes, mark } = data;
  const [phase, setPhase] = useState<Phase>(view.yours && view.mark === 'finished' ? 'programme' : 'dressing');
  const [caption, setCaption] = useState<Caption | null>(null);
  const [guess, setGuess] = useState<{ ask: string; choices: Choice[] } | null>(null);
  const [late, setLate] = useState(false);
  const [paused, setPaused] = useState(false);
  const [piece, setPiece] = useState<PieceId | null>(null);
  const [poster, setPoster] = useState<Poster | null>(null);
  const [laid, setLaid] = useState(0); // how often the table was laid
  const [opened, setOpened] = useState(0); // how often the film was prepared
  const host = useRef<HTMLDivElement>(null);
  const voted = useRef(false);
  const [touched, setTouched] = useState<{ thing: string } | null>(null);

  const theatre = useTheatre(host, {
    caption: setCaption,
    guess(ask, choices) {
      setGuess({ ask, choices });
      mark('guess');
    },
    scene(_, p) {
      setPiece(p);
      // Other phones learn the answer together with the audience, not before.
      // (In some plays the paper model comes before the vote; it does not count.)
      if (voted.current && (p === 'inside' || p === 'truth')) mark('revealed');
    },
    waiting: setLate,
    end: () => finish(),
    tap: (thing) => setTouched({ thing }),
  });
  const stage = theatre === 'none' ? null : theatre;
  // The short film is made on the same stage, as soon as all scenes are there.
  const studio = useMemo(() => {
    const canvas = host.current?.querySelector('canvas');
    return theatre === 'none' ? 'none' : theatre && opened && canvas ? { theatre, canvas } : null;
  }, [theatre, opened]);

  const finish = () => {
    stage?.pause();
    if (stage) setPoster(posterOf(stage, host.current, scenes));
    mark('revealed');
    mark('finished');
    setCaption(null);
    setPhase('programme');
    scrollTo(0, 0);
  };

  // ---------------------------------------------------------------- the stage follows the news

  const { photo, header, last } = view;
  const filming = phase === 'film';
  useEffect(() => {
    if (!stage || photo.status !== 'ready' || filming) return;
    let old = false;
    tableOf(photo).then(async (table) => {
      if (old) return;
      await stage.showTable(table);
      setLaid((n) => n + 1);
    }).catch(report);
    return () => void (old = true);
    // the film keeps the table it began with
  }, [stage, photo]);
  useEffect(() => {
    if (!stage || !laid || !header) return;
    desk.expect(view.tone === 'gentle' ? 'gentle' : view.kind);
    stage.open({ kind: view.kind, header, seed: seedOf(view.code), gentle: view.tone === 'gentle' }).then(() => setOpened((n) => n + 1), report);
  }, [stage, laid, !header]);
  useEffect(() => {
    if (!stage || !opened) return;
    if (last !== null) stage.last(last);
    for (const scene of scenes) stage.add(scene);
  }, [stage, opened, scenes, last]);
  useAwake(phase !== 'programme');

  // The stage goes to sleep with the phone. It wakes up with a tap, because phones give the sound back only then.
  useEffect(() => {
    const seen = () => document.hidden && filming && !guess && setPaused(true);
    document.addEventListener('visibilitychange', seen);
    return () => document.removeEventListener('visibilitychange', seen);
  }, [filming, guess]);
  // A phone call takes the sound away, and the film stands still with it. Then it waits for a tap, like after a pause.
  useEffect(() => {
    if (!stage || !filming || paused || guess) return;
    let silent = 0;
    const look = setInterval(() => {
      silent = desk.state() === 'locked' ? silent + 1 : 0;
      if (silent < 4) return;
      stage.pause();
      setPaused(true);
    }, 500);
    return () => clearInterval(look);
  }, [stage, filming, paused, guess]);

  // Waking up and the title take a quarter of a minute, and by then the first act has long been here.
  const has = (n: number) => scenes.some((s) => s.n === n);
  const written = view.status === 'done' || (has(0) && has(1)) || scenes.some((s) => s.n > 2);
  const ready = opened > 0 && written;
  const raise = useCallback(() => {
    void desk.unlock();
    setPaused(false);
    setPhase('film');
    scrollTo(0, 0);
    stage?.play();
  }, [stage]);
  const toggle = () => {
    if (!stage || guess) return;
    if (paused) void desk.unlock();
    paused ? stage.play() : stage.pause();
    setPaused(!paused);
  };
  useEffect(() => {
    if (!filming) return;
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === 'ArrowRight' && !guess) return stage?.next();
      if (e.key !== ' ' || e.target instanceof HTMLButtonElement) return;
      e.preventDefault();
      toggle();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });
  const again = () => {
    void desk.unlock();
    voted.current = false;
    setPaused(false);
    setGuess(null);
    if (!opened) return setPhase('dressing');
    setPhase('film');
    scrollTo(0, 0);
    stage?.replay();
  };
  const goOn = (choice: number | null) => {
    voted.current = true;
    mark('voted'); // the next scene may already give it away
    setGuess(null);
    stage?.answer(choice);
  };

  // Without 3D there is still a dressing room to wait in: only the table does not wake up.
  if (theatre === 'none' && written && phase !== 'programme') {
    return <ReadThePlay data={data} done={() => (mark('guess'), mark('voted'), mark('revealed'), mark('finished'), setPhase('programme'), scrollTo(0, 0))} />;
  }
  return (
    <main className={`page velvet evening is-${phase} ${guess ? 'is-guess' : ''}`}>
      {phase !== 'film' && <header className="bar"><a className="logo" {...linkTo('/')}>Object Lesson</a></header>}
      <div className="house">
        <div className="screen">
          <div className="screen-canvas" ref={host} onClick={filming ? toggle : undefined} />
          {filming && !guess && <FilmButtons paused={paused} late={late} toggle={toggle} next={() => stage?.next()} skip={view.status === 'done' ? finish : null} />}
          {filming && !guess && <Audience />}
          {filming && <p className="caption" aria-live="polite">{caption?.name && <b>{caption.name}</b>}{caption?.text}</p>}
          {filming && piece && piece !== 'wake' && !guess && <p className="turn" key="turn">Turn your phone for a bigger stage</p>}
          {guess && <Guess data={data} guess={guess} goOn={goOn} />}
        </div>
        {phase === 'dressing' && <DressingRoom data={data} stage={laid ? stage : null} ready={ready} touched={touched} raise={raise} />}
      </div>
      {phase === 'programme' && <Programme data={data} poster={poster} stage={studio} again={again} />}
    </main>
  );
}

function FilmButtons({ paused, late, toggle, next, skip }: { paused: boolean; late: boolean; toggle(): void; next(): void; skip: (() => void) | null }) {
  return (
    <>
      <button className={`film-button ${paused ? 'big' : ''}`} onClick={toggle} aria-label={paused ? 'Go on' : 'Pause'}>
        <svg viewBox="0 0 24 24" aria-hidden="true">{paused ? <path d="M7 3.500v17l14 -8.500z" fill="currentColor" /> : <path d="M6 4h4.500v16H6zM13.500 4H18v16h-4.500z" fill="currentColor" />}</svg>
      </button>
      {!paused && !late && (
        <button className="film-button film-next" onClick={next} aria-label="Next scene">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4v16l11 -8zM16 4h4.500v16H16z" fill="currentColor" /></svg>
        </button>
      )}
      {paused && skip && <button className="btn small plain film-skip" onClick={skip}>Skip to the answer</button>}
      {late && !paused && <p className="film-late" role="status">The next scene is still getting dressed</p>}
    </>
  );
}

/** The same film looks the same on every phone. */
function seedOf(code: string): number {
  let h = 2166136261;
  for (const letter of code) h = Math.imul(h ^ letter.charCodeAt(0), 16777619);
  return h >>> 1;
}
