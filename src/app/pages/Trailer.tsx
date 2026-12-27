import { useEffect, useRef, useState } from 'react';
import { media } from '../../media';
import { filmLink } from '../desk';
import { KEPT } from '../show/recorded';
import { Play } from './icons';
import { TRAILER_OF, cutAt } from './cuts';

/**
 * Twenty seconds of a real film, on the spot where its table just stood. Without sound, and only once all of it is here.
 * It is fetched as a whole, because iPhones play films from an address only if the server can send pieces of a file.
 */
export function useTrailer(): string | null {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    const thrifty = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (thrifty || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const gone = new AbortController();
    let made: string | null = null;
    // The page itself comes first.
    const timer = setTimeout(() => {
      const size = matchMedia('(min-aspect-ratio: 1/1)').matches ? 'wide' : 'tall';
      fetch(media(`/trailer/${size}.mp4`), { signal: gone.signal })
        .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(`trailer: ${r.status}`))))
        .then((film) => setSrc((made = URL.createObjectURL(film))))
        .catch(() => {}); // then the table goes on talking
    }, 600);
    return () => {
      clearTimeout(timer);
      gone.abort();
      if (made) URL.revokeObjectURL(made);
    };
  }, []);
  return src;
}

/** Lies ready behind the table and comes forward when it is `on`. */
export function Trailer({ src, on, done }: { src: string; on: boolean; done(): void }) {
  const film = useRef<HTMLVideoElement>(null);
  const [at, setAt] = useState(0);
  useEffect(() => {
    const video = film.current!;
    if (!on) return;
    let over = false;
    video.currentTime = 0;
    setAt(0);
    video.play().catch(() => !over && done()); // a phone that saves its battery plays nothing by itself
    const timer = setInterval(() => setAt(video.currentTime), 100);
    return () => {
      over = true;
      clearInterval(timer);
      video.pause();
    };
  }, [on, done]);
  const { cut } = cutAt(at);
  return (
    <a className={`trailer ${on ? 'on' : ''}`} {...filmLink(TRAILER_OF)} tabIndex={on ? 0 : -1} aria-hidden={!on} aria-label={`Watch the film ${KEPT[TRAILER_OF].title}`}>
      <video ref={film} src={src} muted playsInline preload="auto" onEnded={done} onError={done} />
      {on && (
        <>
          <span className="trailer-from"><Play /> <i>Watch it with sound</i><b>With sound</b></span>
          {cut.say && <span className={`trailer-say ${cut.high ? 'high' : ''}`}>{cut.name && <b>{cut.name}</b>}{cut.say}</span>}
        </>
      )}
    </a>
  );
}
