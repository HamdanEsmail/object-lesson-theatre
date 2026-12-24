import type { Wear } from '@shared/types';
import type { ReactNode } from 'react';
import type { Build } from './Figure';

/** Paper costumes for the dressing room. Hats sit at 0,0 and are 2 wide; faces are drawn around 0,0 with radius 1. */
const RIM = { stroke: '#fffaf0', strokeWidth: 0.09, strokeLinejoin: 'round' as const, paintOrder: 'stroke' };

const HATS: Partial<Record<Wear, ReactNode>> = {
  fedora: <><path d="M-1.15 .16Q-.9 -.02 -.62 -.06Q-.6 -.86 -.3 -.92Q0 -.74 .3 -.92Q.6 -.86 .62 -.06Q.92 -.04 1.15 .06Q.6 .36 0 .32Q-.7 .36 -1.15 .16Z" fill="#6d6673" {...RIM} /><path d="M-.62 -.1Q0 .1 .62 -.1L.61 -.3Q0 -.1 -.61 -.3Z" fill="#2b2530" /><path d="M0 -.76Q.03 -.6 0 -.48" stroke="#4a4550" strokeWidth=".05" fill="none" /></>,
  cap: <><path d="M-.8 -.05Q-1 -.62 -.5 -.7Q0 -.86 .5 -.7Q1 -.62 .8 -.05Z" fill="#24406e" {...RIM} /><path d="M-.78 -.08H.78Q.9 .16 0 .2Q-.9 .16 -.78 -.08Z" fill="#141f38" /><path d="M0 -.56l.07 .15l.16 .02l-.12 .11l.03 .16L0 -.2l-.14 .08l.03 -.16l-.12 -.11l.16 -.02Z" fill="#ffc53a" /></>,
  tophat: <><path d="M-.56 0L-.62 -1.1Q0 -1.24 .62 -1.1L.56 0Q1 -.06 1.05 .06Q0 .4 -1.05 .06Q-1 -.06 -.56 0Z" fill="#241a2a" {...RIM} /><path d="M-.57 -.06Q0 .12 .57 -.06L.58 -.28Q0 -.12 -.58 -.28Z" fill="#b01f3f" /></>,
  crown: <><path d="M-.6 .1L-.7 -.62L-.32 -.28L0 -.78L.32 -.28L.7 -.62L.6 .1Q0 .22 -.6 .1Z" fill="#ffc53a" {...RIM} /><circle cy="-.1" r=".09" fill="#d3123f" /><circle cx="-.34" cy="-.08" r=".07" fill="#2f7fd1" /><circle cx=".34" cy="-.08" r=".07" fill="#2f7fd1" /></>,
  veil: <><path d="M-.9 1.5Q-1.1 -.3 0 -.42Q1.1 -.3 .9 1.5Q0 1.1 -.9 1.5Z" fill="#1d0f1a" opacity=".45" /><path d="M-.62 0Q-.5 -.5 0 -.5Q.5 -.5 .62 0Q0 .14 -.62 0Z" fill="#1d0f1a" {...RIM} /></>,
  curlers: <g {...RIM}>{[-0.62, 0, 0.62].map((x) => <g key={x} transform={`translate(${x} ${Math.abs(x) * 0.25 - 0.12})`}><rect x="-.27" y="-.17" width=".54" height=".32" rx=".12" fill="#ff7fa8" /><path d="M-.13 -.15v.28M0 -.15v.28M.13 -.15v.28" stroke="#d64a7a" strokeWidth=".04" /></g>)}</g>,
  flower: <g transform="translate(.55 .02) scale(.42)">{[0, 72, 144, 216, 288].map((a) => <circle key={a} cx="0" cy="-.5" r=".46" fill="#d3123f" transform={`rotate(${a})`} {...RIM} />)}<circle r=".3" fill="#8f0f2c" /></g>,
  doctor: <><path d="M-.6 .05L-.66 -.42Q0 -.62 .66 -.42L.6 .05Q0 .16 -.6 .05Z" fill="#fff" stroke="#c9d6df" strokeWidth=".05" /><path d="M0 -.38v.28M-.14 -.24h.28" stroke="#d3123f" strokeWidth=".1" /></>,
};
const ON_THE_FACE: Partial<Record<Wear, ReactNode>> = {
  glasses: <g fill="none" stroke="#1c4d57" strokeWidth=".08"><circle cx="-.31" cy="-.08" r=".34" /><circle cx=".31" cy="-.08" r=".34" /></g>,
  monocle: <g fill="none" stroke="#d9a02a" strokeWidth=".07"><circle cx=".31" cy="-.08" r=".35" /><path d="M.62 .08Q.8 .6 .6 1" strokeWidth=".035" /></g>,
  moustache: <path d="M0 .34Q-.18 .2 -.34 .34Q-.48 .46 -.62 .3Q-.56 .6 -.32 .54Q-.12 .5 0 .42Q.12 .5 .32 .54Q.56 .6 .62 .3Q.48 .46 .34 .34Q.18 .2 0 .34Z" fill="#4a2413" stroke="#fffaf0" strokeWidth=".04" />,
  eyepatch: <><path d="M-1 -.5L1 -.02" stroke="#17101a" strokeWidth=".07" /><path d="M.02 -.3Q.32 -.42 .62 -.2Q.62 .28 .3 .28Q0 .2 .02 -.3Z" fill="#17101a" /></>,
  bandage: <g transform="translate(-.5 -.62) rotate(-24)"><rect x="-.3" y="-.11" width=".6" height=".22" rx=".1" fill="#f1c9a2" stroke="#fffaf0" strokeWidth=".04" /><rect x="-.1" y="-.1" width=".2" height=".2" fill="#e0ab7d" /></g>,
  hoops: <g fill="none" stroke="#ffc53a" strokeWidth=".09"><circle cx="-.92" cy=".42" r=".2" /><circle cx=".92" cy=".42" r=".2" /></g>,
};
/** Around the neck: 0,0 is the middle under the chin. */
const AT_THE_NECK: Partial<Record<Wear, ReactNode>> = {
  pearls: <g fill="#fff6ec" stroke="#cbb09a" strokeWidth=".03">{[-0.72, -0.54, -0.35, -0.12, 0.12, 0.35, 0.54, 0.72].map((x) => <circle key={x} cx={x} cy={0.24 - x * x * 0.42} r=".125" />)}<path d="M0 .3Q.17 .5 0 .64Q-.17 .5 0 .3Z" fill="#d3223f" stroke="#7d0f22" /></g>,
  bow: <path d="M0 0L-.42 -.22V.22ZM0 0L.42 -.22V.22Z" fill="#1c1420" {...RIM} />,
  tie: <path d="M-.12 -.12H.12L.08 .06L.2 .62L0 .82L-.2 .62L-.08 .06Z" fill="#d3223f" {...RIM} />,
  chain: <path d="M-.7 -.12Q0 .72 .7 -.12" fill="none" stroke="#ffc53a" strokeWidth=".13" strokeDasharray=".16 .05" />,
  scarf: <path d="M-.8 -.14Q0 .22 .8 -.14L.76 .14Q.3 .32 .2 .3L.34 .95L.02 .98L-.04 .32Q-.5 .3 -.78 .12Z" fill="#2f8f7c" {...RIM} />,
  badge: <path transform="translate(.5 .3) scale(.42)" d="M0 -.7l.2 .45l.5 .05l-.37 .33l.1 .5L0 .38l-.43 .25l.1 -.5l-.37 -.33l.5 -.05Z" fill="#ffc53a" {...RIM} />,
};

export function Garments({ build: b, wears, layer }: { build: Build; wears: readonly Wear[]; layer: 'back' | 'body' | 'head' }) {
  if (layer === 'back') return wears.includes('cape') ? <Cape build={b} /> : null;
  const hat = Math.min((b.right - b.left) * 0.42, b.r * 1.1), neck = b.y + b.r * Math.max(0.92, Math.min(1.34, (b.bottom - b.y) / b.r - 0.34));
  if (layer === 'body') return (
    <>
      {wears.includes('trench') && <Trench build={b} />}
      {wears.map((w) => AT_THE_NECK[w] && <g key={w} transform={`translate(${b.x} ${neck}) scale(${b.r * 0.9})`}>{AT_THE_NECK[w]}</g>)}
    </>
  );
  return (
    <>
      {wears.map((w) => ON_THE_FACE[w] && <g key={w} transform={`translate(${b.x} ${b.y}) scale(${b.r * 0.98})`}>{ON_THE_FACE[w]}</g>)}
      {wears.map((w) => HATS[w] && (
        <g key={w} transform={`translate(${b.x} ${Math.max(b.crown + hat * 0.12, b.y - b.r * 1.02)}) scale(${hat})`}><g className="figure-hat">{HATS[w]}</g></g>
      ))}
    </>
  );
}

/** Hangs behind the body, with a high collar and a red lining. */
function Cape({ build: { left, right, bottom, x, y, r } }: { build: Build }) {
  const wide = Math.max((right - left) * 0.62, r * 1.5), foot = bottom + r * 0.1;
  const shape = (k: number) => `M${x - r * 0.9} ${y - r * 0.9 * k}Q${x - wide * 0.9 * k} ${y} ${x - wide * k} ${foot}Q${x} ${foot + r * 0.3 * k} ${x + wide * k} ${foot}Q${x + wide * 0.9 * k} ${y} ${x + r * 0.9} ${y - r * 0.9 * k}L${x} ${y}Z`;
  return (
    <g strokeLinejoin="round">
      <path d={shape(1)} fill="#2a1430" stroke="#fffaf0" strokeWidth={r * 0.13} paintOrder="stroke" />
      <path d={shape(0.9)} fill="#c21f3c" />
    </g>
  );
}

function Trench({ build: { left, right, bottom, x, y, r } }: { build: Build }) {
  const neck = y + r * 0.86, wide = Math.max((right - left) * 0.5, r * 1.12), foot = Math.max(bottom, neck + r * 1.05) + r * 0.06;
  const at = (dx: number, dy: number) => `${(x + dx * wide).toFixed(1)} ${(neck + dy * r).toFixed(1)}`;
  const lapel = (side: 1 | -1) => `M${at(side * 0.24, -0.1)}L${at(side * 0.74, -0.42)}L${at(side * 0.66, 0.16)}L${at(side * 0.42, 0.24)}L${at(side * 0.03, 0.95)}Z`;
  return (
    <g strokeLinejoin="round">
      <path d={`M${at(-0.62, -0.44)}Q${at(-1.02, -0.2)} ${at(-1.08, 0.5)}L${(x - wide * 1.12).toFixed(1)} ${foot}H${(x + wide * 1.12).toFixed(1)}L${at(1.08, 0.5)}Q${at(1.02, -0.2)} ${at(0.62, -0.44)}Q${at(0, 0.5)} ${at(-0.62, -0.44)}Z`} fill="#c99a4e" stroke="#fffaf0" strokeWidth={r * 0.13} paintOrder="stroke" />
      <path d={`M${at(-0.3, 0)}Q${at(0, 0.14)} ${at(0.3, 0)}L${at(0, 0.98)}Z`} fill="#fffaf0" />
      <path d={`M${at(-0.08, 0.08)}L${at(0.08, 0.08)}L${at(0.13, 0.62)}L${at(0, 0.84)}L${at(-0.13, 0.62)}Z`} fill="#c21f3c" />
      <path d={lapel(-1) + lapel(1)} fill="#dcb26b" stroke="#8f6424" strokeWidth={r * 0.03} />
      {[-0.3, 0.3].map((dx) => <circle key={dx} cx={x + dx * wide} cy={neck + r * 0.72} r={r * 0.06} fill="#6d451a" />)}
    </g>
  );
}
