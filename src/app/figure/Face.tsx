import type { Mood } from '@shared/types';
import type { Build } from './Figure';

/** What a mood does to the lids (0 open, 1 shut), the brows (tilt, height) and the mouth. All in units of the face. */
const MOODS: Record<Mood, { lid: number; tilt: number; up: number; mouth: string; open?: boolean }> = {
  calm: { lid: 0.12, tilt: 0, up: 0, mouth: 'M-.2 .5Q0 .57 .2 .5' },
  happy: { lid: 0, tilt: -4, up: 0.08, mouth: 'M-.28 .44Q0 .5 .28 .44Q.2 .78 0 .78Q-.2 .78 -.28 .44Z', open: true },
  proud: { lid: 0.3, tilt: -3, up: 0.1, mouth: 'M-.24 .48Q0 .66 .24 .48' },
  smug: { lid: 0.42, tilt: 5, up: 0.05, mouth: 'M-.18 .54Q.08 .62 .28 .44' },
  sly: { lid: 0.36, tilt: 9, up: 0.04, mouth: 'M-.12 .55Q.1 .6 .28 .43' },
  loving: { lid: 0.2, tilt: -8, up: 0.1, mouth: 'M-.24 .46Q0 .7 .24 .46' },
  sad: { lid: 0.28, tilt: -17, up: 0.04, mouth: 'M-.2 .6Q0 .44 .2 .6' },
  crying: { lid: 0.3, tilt: -20, up: 0.06, mouth: 'M-.22 .66Q0 .4 .22 .66Q0 .74 -.22 .66Z', open: true },
  hurt: { lid: 0.25, tilt: -13, up: 0, mouth: 'M-.18 .58Q0 .47 .18 .56' },
  scared: { lid: -0.1, tilt: -14, up: 0.14, mouth: 'M-.2 .56q.07 -.08 .13 0t.13 0t.13 0' },
  shocked: { lid: -0.15, tilt: -5, up: 0.2, mouth: 'M-.13 .58a.13 .18 0 1 0 .26 0a.13 .18 0 1 0 -.26 0Z', open: true },
  angry: { lid: 0.24, tilt: 19, up: -0.08, mouth: 'M-.26 .6Q0 .42 .26 .6' },
  grumpy: { lid: 0.42, tilt: 13, up: -0.07, mouth: 'M-.22 .58Q0 .46 .22 .58' },
  stern: { lid: 0.3, tilt: 10, up: -0.05, mouth: 'M-.2 .54L.2 .54' },
  puzzled: { lid: 0.1, tilt: 8, up: 0.1, mouth: 'M-.18 .54Q0 .47 .18 .57' },
  tired: { lid: 0.6, tilt: -4, up: -0.02, mouth: 'M-.14 .55Q0 .5 .14 .55' },
};

const IRIS = ['#9a5f1c', '#3c8050', '#2f6d9e', '#8a4a16', '#6b4aa0'];

export function Face({ build: { x, y, r, colour }, mood, late, lashes, who }: { build: Build; mood: Mood; late: number; lashes: boolean; who: string }) {
  const m = MOODS[mood], iris = IRIS[[...who].reduce((n, letter) => n + letter.charCodeAt(0), 0) % IRIS.length];
  const eye = (side: -1 | 1) => (
    <g transform={`translate(${side * 0.31} -.08)`} key={side}>
      <ellipse cx=".02" cy=".04" rx=".28" ry=".31" fill="#1d0510" opacity=".25" />
      <ellipse rx=".27" ry=".3" fill="#fff" />
      <g className="figure-look">
        <circle r=".18" cy="-.01" fill={iris} />
        <circle r=".18" cy="-.01" fill="none" stroke="#1a0a0a" strokeOpacity=".45" strokeWidth=".03" />
        <circle r=".105" cy="-.01" fill="#1a0a0a" />
        <circle r=".055" cx="-.065" cy="-.085" fill="#fff" />
      </g>
      <clipPath id={`lid${side}${Math.round(x)}`}><ellipse rx=".285" ry=".315" /></clipPath>
      <g clipPath={`url(#lid${side}${Math.round(x)})`}>
        <rect x="-.3" y={-0.94 + Math.max(0, m.lid) * 0.62} width=".6" height=".62" fill={colour} stroke="#43102a" strokeWidth=".035" />
        <rect className="figure-blink" style={{ animationDelay: `${-late * 1.7}s` }} x="-.3" y="-.33" width=".6" height=".66" fill={colour} />
      </g>
      {lashes && <path d={side < 0 ? 'M-.25 -.12l-.13 -.1M-.2 -.21l-.1 -.14M-.1 -.28l-.04 -.15' : 'M.25 -.12l.13 -.1M.2 -.21l.1 -.14M.1 -.28l.04 -.15'} stroke="#1a0a0a" strokeWidth=".035" strokeLinecap="round" />}
      <path d="M-.21 0Q0 -.09 .21 0" transform={`translate(0 ${-0.43 - m.up}) rotate(${side * -m.tilt})`} fill="none" stroke="#3a1a10" strokeWidth=".095" strokeLinecap="round" />
    </g>
  );
  return (
    <g transform={`translate(${x} ${y}) scale(${r * 0.98})`}>
      {eye(-1)}
      {eye(1)}
      <path d={m.mouth} fill={m.open ? '#7a1024' : 'none'} stroke={lashes ? '#d3123f' : '#3a1010'} strokeWidth={lashes ? 0.075 : 0.05} strokeLinecap="round" strokeLinejoin="round" />
      {mood === 'crying' && <path className="figure-tear" d="M-.36 .22q-.07 .12 0 .16q.07 -.04 0 -.16ZM.36 .22q-.07 .12 0 .16q.07 -.04 0 -.16Z" fill="#7cc8f2" />}
    </g>
  );
}
