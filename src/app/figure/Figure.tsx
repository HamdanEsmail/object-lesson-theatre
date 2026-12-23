import type { Mood, Thing, Wear } from '@shared/types';
import { memo, useId, useMemo } from 'react';
import { faceSpot, pathOf, points } from './geometry';
import { Face } from './Face';
import { Garments } from './Garments';
import '../style/figure.css';

/** Measures of one body, in pixels of the photo. Everything that is worn or drawn on it follows from these. */
export interface Build {
  left: number; right: number; top: number; bottom: number;
  /** Middle and half the width of the face. */
  x: number; y: number; r: number;
  /** Where a hat sits. */
  crown: number;
  colour: string;
}

function measure(thing: Thing, width: number, height: number) {
  const flat = points(thing.outline, width, height);
  const cx = (thing.box.x + thing.box.w / 2) * width, cy = (thing.box.y + thing.box.h / 2) * height;
  const a = (thing.up * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
  const line = flat.map(([x, y]): [number, number] => [cx + (x - cx) * cos - (y - cy) * sin, cy + (x - cx) * sin + (y - cy) * cos]);
  const xs = line.map((p) => p[0]), ys = line.map((p) => p[1]);
  const spot = faceSpot(line);
  // Around the face the highest point carries the hat.
  const above = line.filter(([x, y]) => Math.abs(x - spot.x) < spot.r * 0.9 && y < spot.y).map((p) => p[1]);
  const build: Build = {
    left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys),
    x: spot.x, y: spot.y, r: spot.r, crown: above.length ? Math.min(...above) : spot.y - spot.r, colour: thing.colour,
  };
  return { path: pathOf(line), turn: thing.up ? `rotate(${thing.up} ${cx} ${cy})` : undefined, build };
}

interface Props {
  thing: Thing;
  photo: { url: string; width: number; height: number };
  wears?: readonly Wear[];
  mood?: Mood;
  arms?: boolean;
  /** Seconds, so that not everybody blinks at once. */
  late?: number;
  className?: string;
}

/** A thing of the photo as a paper figure: cut out along its line, with a white rim, a face, gloves and a costume. */
export const Figure = memo(function Figure({ thing, photo, wears = [], mood = 'calm', arms = true, late = 0, className = '' }: Props) {
  const id = useId();
  const { path, turn, build: b } = useMemo(() => measure(thing, photo.width, photo.height), [thing, photo.width, photo.height]);
  const w = b.right - b.left, h = b.bottom - b.top, rim = Math.max(w, h) * 0.022;
  const side = Math.max(w * 0.3, b.r * 0.9), head = Math.max(b.r * 1.5, h * 0.3);
  const view = [b.left - side, b.top - head, w + side * 2, h + head + rim * 4];
  return (
    <svg className={`figure ${className}`} viewBox={view.map((v) => v.toFixed(1)).join(' ')} aria-hidden="true">
      <clipPath id={id}><path d={path} /></clipPath>
      <g className="figure-sway" style={{ transformOrigin: `${b.x}px ${b.bottom}px`, animationDelay: `${-late}s` }}>
        <Garments build={b} wears={wears} layer="back" />
        {arms && <Arms build={b} />}
        <path d={path} fill="#fffaf0" stroke="#fffaf0" strokeWidth={rim * 2} strokeLinejoin="round" className="figure-rim" />
        <g clipPath={`url(#${id})`}><image href={photo.url} width={photo.width} height={photo.height} preserveAspectRatio="none" transform={turn} /></g>
        <Garments build={b} wears={wears} layer="body" />
        <Face build={b} mood={mood} late={late} who={thing.id} lashes={wears.includes('lipstick') || wears.includes('pearls')} />
        <Garments build={b} wears={wears} layer="head" />
      </g>
    </svg>
  );
});

function Arms({ build: { left, right, y, r } }: { build: Build }) {
  const s = Math.min(r, (right - left) * 0.4), at = y + s * 0.55;
  return (
    <g fill="none" strokeLinecap="round">
      <g className="figure-wave" style={{ transformOrigin: `${right - s * 0.2}px ${at}px` }}>
        <path d={`M${right - s * 0.25} ${at}q${s * 0.75} ${s * 0.35} ${s * 0.85} ${-s * 0.75}`} stroke="#5a3018" strokeWidth={s * 0.17} />
        <Glove x={right + s * 0.6} y={at - s * 0.95} s={s * 0.36} open />
      </g>
      <path d={`M${left + s * 0.25} ${at}q${-s * 0.75} ${s * 0.1} ${-s * 0.6} ${s * 0.75}`} stroke="#5a3018" strokeWidth={s * 0.17} />
      <Glove x={left - s * 0.36} y={at + s * 0.85} s={s * 0.3} />
    </g>
  );
}

/** A white theatre glove. */
function Glove({ x, y, s, open }: { x: number; y: number; s: number; open?: boolean }) {
  const fingers = open ? 'M-.45 -.2L-.75 -.95M-.15 -.35L-.25 -1.2M.18 -.35L.28 -1.15M.45 -.15L.8 -.8M.4 .25L1.05 .05' : 'M-.5 .1L-.55 .55M-.18 .2L-.2 .75M.15 .2L.15 .72M.45 .1L.5 .5';
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <g stroke="#43102a" fill="#43102a"><path d={fingers} strokeWidth=".58" /><circle r=".72" strokeWidth="0" /></g>
      <g stroke="#fffaf0" fill="#fffaf0"><path d={fingers} strokeWidth=".4" /><circle r=".62" strokeWidth="0" /></g>
      <path d="M-.22 .3v-.32M0 .34v-.34M.22 .3v-.32" stroke="#43102a" strokeWidth=".07" />
    </g>
  );
}
