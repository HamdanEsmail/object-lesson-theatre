import { useEffect, useRef, useState } from 'react';
import { createTheatre } from '../../stage';
import { modelPlay } from '../../stage/dev/model-play';
import { loadTable } from '../../stage/dev/sheets';
import { silentDesk } from '../../stage/dev/silent';
import { report } from '../errors';
import { type Pace, type Take, paceOf } from './pace';
import '../style/speed.css';

/** The scenes with the most on stage. They play faster than in the evening, so the theatre has less time to prepare. */
const HEAVY = ['wake', 'grill', 'evidence', 'inside', 'truth', 'end'];
const HURRY = 1.6;

interface Result { all: Pace; scenes: Pace[]; phone: [string, string][] }

/** Not linked anywhere: plays the heaviest scenes and says how many pictures a second this phone can show. */
export default function SpeedPage() {
  const host = useRef<HTMLDivElement>(null);
  const [turn, setTurn] = useState(0);
  const [now, setNow] = useState('The curtain opens in a moment');
  const [result, setResult] = useState<Result | null>(null);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    const canvas = document.createElement('canvas');
    host.current!.append(canvas);
    let gone = false, close = () => {};
    measure(canvas, setNow, (stop) => (close = stop), () => gone).then((r) => !gone && setResult(r), (why: unknown) => {
      if (gone) return;
      report(why);
      setBroken(true);
    });
    return () => {
      gone = true;
      close();
      canvas.remove();
    };
  }, [turn]);

  const again = () => {
    setResult(null);
    setTurn(turn + 1);
  };
  return (
    <main className="speed velvet">
      <div ref={host} className="speed-stage" aria-hidden="true" />
      {!result && <p className="speed-now" role="status">{broken ? 'This browser cannot draw the theatre.' : `Measuring. Please do not touch the screen. ${now}`}</p>}
      {result && <Results {...result} again={again} />}
    </main>
  );
}

function Results({ all, scenes, phone, again }: Result & { again(): void }) {
  return (
    <div className="speed-result">
      <h1>{verdict(all)}</h1>
      <div className="speed-big">
        <p><b>{Math.round(all.middle)}</b> pictures a second</p>
        <p><b>{Math.round(all.slowest)}</b> in the slowest second</p>
      </div>
      <table>
        <thead><tr><th>Scene</th><th>Usually</th><th>Slowest second</th><th>Longest wait</th></tr></thead>
        <tbody>
          {scenes.map((s) => (
            <tr key={s.name}><td>{s.name}</td><td>{Math.round(s.middle)}</td><td>{Math.round(s.slowest)}</td><td>{Math.round(s.gap)} ms</td></tr>
          ))}
        </tbody>
      </table>
      <dl>{phone.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <button className="btn" onClick={again}>Measure again</button>
    </div>
  );
}

const verdict = ({ middle, slowest }: Pace): string =>
  middle >= 45 && slowest >= 30 ? 'Smooth.' : middle >= 30 && slowest >= 15 ? 'Good enough.' : 'Too slow.';

async function measure(canvas: HTMLCanvasElement, say: (what: string) => void, stopper: (stop: () => void) => void, gone: () => boolean): Promise<Result> {
  const table = await loadTable(), { kind, header, scenes } = modelPlay('bath'), takes: Take[] = [];
  if (gone()) return new Promise(() => {});
  let over = () => {}, frame = 0, open = true;
  const ended = new Promise<void>((done) => (over = done));
  const theatre = createTheatre(canvas, silentDesk(undefined, HURRY), {
    caption() {}, tap() {}, guess: () => theatre.answer(0), end: () => over(),
    scene(_, piece) {
      takes.push({ name: piece, at: [] });
      say(`Scene ${takes.length} of ${HEAVY.length}`);
    },
    waiting(on) {
      // The time behind the curtain is no part of any scene.
      if (on) takes.push({ name: 'curtain', at: [] });
    },
  }, { calm: false });
  const stop = () => {
    if (!open) return;
    open = false;
    cancelAnimationFrame(frame);
    theatre.close();
  };
  stopper(stop);
  const look = (t: number) => {
    frame = requestAnimationFrame(look);
    takes.at(-1)?.at.push(t);
  };
  frame = requestAnimationFrame(look);
  await theatre.showTable(table);
  await theatre.open({ kind, header, seed: 3, gentle: false });
  for (const s of scenes) theatre.add({ ...s, skip: !HEAVY.includes(s.piece) });
  theatre.play();
  await ended;
  const phone = aboutPhone(canvas);
  stop();
  const played = takes.filter((t) => t.name !== 'curtain' && t.at.length > 1);
  return { all: paceOf(played, 'all'), scenes: played.map((t) => paceOf([t], t.name)), phone };
}

/** What helps to understand the numbers on a screenshot. Nothing of it is sent anywhere. */
function aboutPhone(canvas: HTMLCanvasElement): [string, string][] {
  const gl = canvas.getContext('webgl2'), names = gl?.getExtension('WEBGL_debug_renderer_info');
  const { deviceMemory } = navigator as { deviceMemory?: number };
  return [
    ['Screen', `${screen.width} x ${screen.height}, ${devicePixelRatio} pixels each way`],
    ['Theatre', `${canvas.width} x ${canvas.height} pixels, ${(canvas.width / (canvas.clientWidth || 1)).toFixed(2)} each way`],
    ['Graphics', gl ? String(gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : 'unknown'],
    ['Processor', `${navigator.hardwareConcurrency} cores${deviceMemory ? `, ${deviceMemory} GB of memory` : ''}`],
    ['Browser', navigator.userAgent],
  ];
}
