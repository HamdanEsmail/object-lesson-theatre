import { useEffect, useRef, useState } from 'react';
import type { Theatre } from '../../stage/api';
import { desk, rate } from '../desk';
import { report } from '../errors';
import type { ShowData } from '../show/data';
import { hand, nameOf, save } from '../show/share';
import { useAwake } from '../show/useTheatre';
import { CARD, canFilm, sizeFor } from './shape';

/** In tests the evening runs faster, and the film gets fewer pictures. */
const FPS = rate === 1 ? 30 : 2;

/** The stage has room for one film at a time: whoever cancels and begins again waits until the first one has left it. */
let before: Promise<unknown> = Promise.resolve();

/** Not for plays without voices, and not for browsers that write no films. */
export const canSend = (data: ShowData): boolean => canFilm() && data.scenes.some((s) => s.clips.length > 0) && data.scenes.some((s) => s.piece === 'truth' && !s.skip);

/** The short version of the film as a file: half a minute with the question and its answer, for somebody who was not at the table. */
export function SendFilm({ data, stage, done }: { data: ShowData; stage: { theatre: Theatre; canvas: HTMLCanvasElement } | null; done(): void }) {
  const { view } = data, title = view.header?.title ?? 'Object Lesson';
  const [far, setFar] = useState(0);
  const [ready, setReady] = useState<{ file: File; url: string; cover: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [tall] = useState(() => innerHeight > innerWidth);
  const canvas = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null);
  const shape = sizeFor(tall), { W, H, high, page } = shape;
  useAwake(!ready);
  useEffect(() => box.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    if (!stage || !canvas.current) return;
    const stop = new AbortController(), screen = canvas.current;
    let url = '';
    before = before.then(async () => {
      stop.signal.throwIfAborted();
      const short = await stage.theatre.short({ w: page, h: (page * high) / W, ratio: W / page }, CARD);
      if (!short) throw new Error('this play has no short version');
      try {
        stop.signal.throwIfAborted();
        const whole = data.recorded || view.keep;
        const words = { question: view.question, title, address: [location.host, ...(whole ? [`/s/${view.code}`] : [])], whole };
        const { film, cover } = await (await import('./film')).filmed(short, stage.canvas, screen, desk, words, shape, FPS, setFar, stop.signal);
        url = URL.createObjectURL(film);
        setReady({ file: new File([film], `${nameOf(title)}.mp4`, { type: 'video/mp4' }), url, cover });
      } finally {
        short.close();
      }
    }).catch((e: unknown) => {
      if (stop.signal.aborted) return;
      report(e);
      setFailed(true);
    });
    return () => {
      stop.abort();
      if (url) URL.revokeObjectURL(url);
    };
    // One film for one opening of this window.
  }, [stage]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && done();
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });
  const shares = ready && navigator.canShare?.({ files: [ready.file] });
  return (
    <div className={`short ${tall ? 'tall' : ''}`} ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-label="The short film">
      <div className="short-screen">
        {ready ? <video src={ready.url} poster={ready.cover} width={W} height={H} controls playsInline aria-label={`The short film: ${view.question}`} /> : <canvas ref={canvas} width={W} height={H} role="img" aria-label="The film while it is being made" />}
      </div>
      <div className="short-side">
        {failed ? (
          <>
            <h2>This browser can’t make the film</h2>
            <p>The poster works everywhere.</p>
          </>
        ) : ready ? (
          <>
            <h2>Your short film is ready</h2>
            <p>The question, the big moment and the answer. Good for a family chat, or for a lesson.</p>
            {shares && <button className="btn" onClick={() => void hand(ready.file, title, view.question).catch(report)}>Send it</button>}
            <button className={`btn ${shares ? 'plain' : ''}`} onClick={() => save(ready.file)}>Save it</button>
          </>
        ) : (
          <>
            <h2>Making your short film</h2>
            <p>The question, the big moment and the answer. It is made on this device, and nothing is uploaded.</p>
            <progress value={far} max={1} aria-label="How far it is" />
          </>
        )}
        <button className="lk" onClick={done}>{ready || failed ? 'Back' : 'Cancel'}</button>
      </div>
    </div>
  );
}
