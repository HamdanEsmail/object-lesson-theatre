import { useCallback, useEffect, useState } from 'react';
import { media } from '../../media';
import { Trailer, useTrailer } from './Trailer';

/**
 * The first five seconds: a table that has just heard a child's question. One still picture, taken in our own theatre;
 * only the paper bubbles and the eyelids move, so that it costs a phone nothing. Then its things play the first answer.
 */
const TALK = [
  { ask: 'Why does toast land butter side down?', who: 'bread', say: 'Ow! Not again!' },
  { ask: 'Why do my fingers go wrinkly in the bath?', who: 'teapot', say: 'I play the detective!' },
  { ask: 'Why do onions make me cry?', who: 'napkin', say: 'Crying? That is my part.' },
  { ask: 'How does popcorn pop?', who: 'omelette', say: 'Please, not the hot pan.' },
  { ask: 'Why is the sea salty?', who: 'bread', say: 'Do not look at me!' },
] as const;

/** Where the eyes are in the two pictures: x, y, radius. */
interface View { src: string; w: number; h: number; eyes: { lid: string; at: [number, number, number][] }[] }
const TALL: View = {
  src: media('/pictures/table-tall.webp'), w: 1170, h: 1500,
  eyes: [
    { lid: '#e9d4a4', at: [[202, 652, 30], [269, 653, 30]] },
    { lid: '#b4532c', at: [[859, 726, 33], [929, 734, 33]] },
    { lid: '#eec04a', at: [[352, 960, 38], [446, 963, 38]] },
    { lid: '#a6748f', at: [[1061, 1053, 44], [1152, 1055, 44]] },
  ],
};
const WIDE: View = {
  src: media('/pictures/table-wide.webp'), w: 2000, h: 1250,
  eyes: [
    { lid: '#e9d4a4', at: [[680, 438, 28], [748, 440, 28]] },
    { lid: '#b4532c', at: [[1430, 520, 36], [1525, 520, 36]] },
    { lid: '#eec04a', at: [[873, 787, 44], [984, 787, 44]] },
    { lid: '#a6748f', at: [[1762, 890, 52], [1880, 890, 52]] },
    { lid: '#e2d5c8', at: [[125, 592, 42], [218, 592, 42]] },
  ],
};

export function WakingTable() {
  const [n, setN] = useState(0), [playing, setPlaying] = useState(false);
  const film = useTrailer();
  useEffect(() => {
    if (playing || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // The first question gets its answer, as soon as the film is here.
    const timer = setTimeout(() => (n === 0 && film ? setPlaying(true) : setN((n + 1) % TALK.length)), n === 0 ? 4200 : 5200);
    return () => clearTimeout(timer);
  }, [n, playing, film]);
  const next = useCallback(() => (setPlaying(false), setN(1)), []);
  const { ask, who, say } = TALK[n]!;
  return (
    <div className={`waking ${playing ? 'is-playing' : ''}`}>
      <div role="img" aria-label={`A breakfast table whose things have opened their eyes. Somebody asks: ${TALK[0].ask}`}>
        <Still {...TALL} className="waking-tall" />
        <Still {...WIDE} className="waking-wide" />
      </div>
      <div className="waking-ask" key={`ask${n}`} aria-hidden="true">
        <svg viewBox="0 0 362 142" preserveAspectRatio="none" aria-hidden="true"><path d="M22 30 L300 24 Q318 24 326 30 L356 0 L345 50 L348 108 Q348 124 330 126 L30 132 Q12 132 11 116 L7 46 Q7 31 22 30Z" fill="#fffaf0" /></svg>
        <span className="cray">{ask}</span>
      </div>
      <div className={`waking-say at-${who}`} key={`say${n}`} aria-hidden="true">{say}</div>
      {film && <Trailer src={film} on={playing} done={next} />}
    </div>
  );
}

function Still({ src, w, h, eyes, className }: View & { className: string }) {
  return (
    <svg className={className} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <image href={src} width={w} height={h} />
      {eyes.map(({ lid, at }, i) => (
        <g key={lid} className="lid" style={{ animationDelay: `${1.3 + i * 1.37}s`, animationDuration: `${4.1 + i * 0.9}s` }}>
          {at.map(([x, y, r]) => (
            <g key={x}>
              <circle cx={x} cy={y} r={r} fill={lid} />
              <path d={`M${x - r * 0.8} ${y + r * 0.3}Q${x} ${y + r * 0.85} ${x + r * 0.8} ${y + r * 0.3}`} fill="none" stroke="#43102a" strokeWidth={r * 0.14} strokeLinecap="round" />
            </g>
          ))}
        </g>
      ))}
    </svg>
  );
}
