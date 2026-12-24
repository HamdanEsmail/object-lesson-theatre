import type { ReadyScene, ShowView } from '../../shared/types';
import { tableOf } from '../../src/app/table';
import { type Making, bars, clock } from '../../src/app/pages/making/times';
import { PLACE } from '../../src/sound/catalogue';
import { decode, fetched } from '../../src/sound/load';
import { mouth } from '../../src/sound/loudness';
import { canvas, inkOf } from '../../src/stage/canvas';
import { type Production, produce } from '../../src/stage/film';
import { loadFonts } from '../../src/stage/fonts';
import { clamp, ease, mix, ramp } from '../../src/stage/math';
import { type Reel, type Voice, captionAt, project, stage } from '../../src/stage/reel';
import { World } from '../../src/stage/world';
import { type Drawn, HIGH, type Piece, RATE, SHOTS, TUNES, WIDE, longOf } from './shots';

/** What tools/demo.mjs calls: draws the demo film picture by picture, and says where its sounds belong. */
declare global {
  interface Window {
    plan(): { shots: typeof SHOTS; tunes: typeof TUNES; places: typeof PLACE; rate: number };
    picture(shot: number, i: number): Promise<string>;
    card(second: number): Promise<string>;
  }
}
window.plan = () => ({ shots: SHOTS, tunes: TUNES, places: PLACE, rate: RATE });

const out = canvas(WIDE, HIGH), g = inkOf(out);
/** Pixels of the stage for one of the film. */
const SHARP = 1.25;
const SUN = '#ffd23f', CREAM = '#fffaf0', BLUSH = '#ffdfe7', PLUM = '#43102a', PENCIL = '#2f55c8', DARK = '#5a0a1e';
const SHOW = 'Shrikhand', LOUD = '"Lilita One"', HAND = '"Gochi Hand"', TEXT = '"Baloo 2"';

// ---------------------------------------------------------------- the films
interface Hall { film: Production; world: World; reels: Map<string, Reel>; view: ShowView }
const halls = new Map<string, Promise<Hall>>();
const hallOf = (show: string): Promise<Hall> => {
  let hall = halls.get(show);
  if (!hall) halls.set(show, (hall = open(show)));
  return hall;
};
async function open(show: string): Promise<Hall> {
  const { view, scenes } = (await (await fetch(`/shows/${show}/show.json`)).json()) as { view: ShowView; scenes: ReadyScene[] };
  const world = new World(canvas(8, 8), { keep: true, shadows: 1024 });
  world.resize(WIDE, HIGH, SHARP);
  const film = produce(world, await tableOf(view.photo), { kind: view.kind, header: view.header!, seed: 3, gentle: !!view.header && show === 'the-songs-that-stay', calm: false });
  const wanted = new Set(SHOTS.flatMap((s) => ('show' in s && s.show === show ? [s.scene] : [])));
  // every scene is built, in their order: what was done to somebody is still seen in the next one
  const reels = new Map<string, Reel>();
  for (const scene of scenes.filter((s) => !s.skip)) reels.set(scene.piece, stage(film, scene, { voices: wanted.has(scene.piece) ? await mouths(show, scene) : new Map() }));
  return { film, world, reels, view };
}
/** Only how far the mouths open: the voices themselves come from the mixdown. */
async function mouths(show: string, scene: ReadyScene): Promise<Map<number, Voice>> {
  return new Map(await Promise.all(scene.clips.map(async (c): Promise<[number, Voice]> => {
    const sound = await decode(await fetched(c.url.startsWith('/') ? c.url : `/shows/${show}/${c.url}`), 24_000);
    return [c.beat, { seconds: c.seconds, loudness: mouth(sound.getChannelData(0), sound.sampleRate), play: () => () => {} }];
  })));
}

async function piece(s: Piece, t: number): Promise<void> {
  const { film, world, reels } = await hallOf(s.show), reel = reels.get(s.scene)!, u = s.from + t;
  project(film, reel, u);
  g.drawImage(world.canvas, 0, 0, WIDE, HIGH);
  const words = captionAt(film, reel, u);
  if (words) caption(words.name, words.text.replace(/\*/g, ''));
  if (s.ask) slip(s.ask, ramp(t, 0.05, 0.4, ease.back), 60, 54, 62, s.long ? 1700 : 900);
}

// ---------------------------------------------------------------- words
const font = (size: number, face: string, weight = 400) => (g.font = `${weight} ${size}px ${face}`);
function broken(text: string, wide: number): string[] {
  const lines = [''];
  for (const word of text.split(' ')) {
    const longer = `${lines.at(-1)} ${word}`.trim();
    if (g.measureText(longer).width > wide && lines.at(-1)) lines.push(word);
    else lines[lines.length - 1] = longer;
  }
  return lines;
}
function balanced(text: string, wide: number): string[] {
  const few = broken(text, wide).length;
  let narrow = wide;
  while (narrow > 200 && broken(text, narrow - 20).length === few) narrow -= 20;
  return broken(text, narrow);
}
function outlined(text: string, x: number, y: number, fill: string, stroke: string, thick: number) {
  g.lineJoin = 'round';
  g.strokeStyle = stroke;
  g.lineWidth = thick;
  g.strokeText(text, x, y);
  g.fillStyle = fill;
  g.fillText(text, x, y);
}
function caption(name: string, text: string) {
  g.textAlign = 'center';
  font(56, TEXT, 800);
  const lines = balanced(text, 1660), top = HIGH - 62 - (lines.length - 1) * 64;
  lines.forEach((l, i) => outlined(l, WIDE / 2, top + i * 64, '#ffe3c2', 'rgba(6,8,24,.92)', 13));
  font(36, LOUD);
  outlined(name, WIDE / 2, top - 64, SUN, 'rgba(6,8,24,.92)', 11);
}
/** Big words in the letters of the house, popping in. */
function shout(text: string, y: number, size: number, k: number, x = WIDE / 2, wide = 1640) {
  if (k <= 0) return;
  g.save();
  g.translate(x, y);
  g.scale(mix(0.6, 1, k), mix(0.6, 1, k));
  g.globalAlpha = clamp(k * 1.6);
  g.textAlign = 'center';
  font(size, SHOW);
  const lines = balanced(text, wide);
  lines.forEach((l, i) => outlined(l, 0, (i - (lines.length - 1) / 2) * size * 1.12 + size * 0.34, SUN, DARK, size * 0.19));
  g.restore();
}
function rounded(x: number, y: number, w: number, h: number, r: number, fill: string, shadow = true) {
  g.save();
  if (shadow) (g.shadowColor = 'rgba(20,0,10,.5)'), (g.shadowBlur = 34), (g.shadowOffsetY = 14);
  g.fillStyle = fill;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
  g.restore();
}
/** A question in handwriting on a slip of paper. */
function slip(text: string, k: number, x: number, y: number, size = 62, wide = 900, shown = text.length) {
  if (k <= 0) return;
  g.save();
  font(size, HAND);
  g.textAlign = 'left';
  const lines = balanced(text, wide), w = Math.max(...lines.map((l) => g.measureText(l).width)) + size * 1.1, h = lines.length * size * 1.02 + size * 0.62;
  g.translate(x + w / 2, y + h / 2);
  g.rotate(-0.022);
  g.scale(k, k);
  rounded(-w / 2, -h / 2, w, h, 20, CREAM);
  g.fillStyle = PENCIL;
  let left = shown;
  lines.forEach((l, i) => {
    g.fillText(l.slice(0, Math.max(0, left)), -w / 2 + size * 0.55, -h / 2 + size * (1.1 + i * 1.02));
    left -= l.length + 1;
  });
  g.restore();
}
function velvet() {
  const ground = g.createRadialGradient(WIDE / 2, 120, 100, WIDE / 2, 420, 1500);
  ground.addColorStop(0, '#8a1d42');
  ground.addColorStop(0.55, '#4b0c26');
  ground.addColorStop(1, '#2a0715');
  g.fillStyle = ground;
  g.fillRect(0, 0, WIDE, HIGH);
}
const pictures = new Map<string, Promise<HTMLImageElement>>();
const picture = (url: string): Promise<HTMLImageElement> => {
  let found = pictures.get(url);
  if (!found) {
    const img = new Image();
    img.src = url;
    pictures.set(url, (found = img.decode().then(() => img)));
  }
  return found;
};

// ---------------------------------------------------------------- what is drawn for this film
const FIRST = SHOTS.find((s): s is Piece => 'show' in s)!;
/** The photo as the first film begins with it, so that one goes over into the other. */
let still: HTMLCanvasElement | undefined;
async function photo(near = 1) {
  if (!still) {
    const { film, world, reels } = await hallOf(FIRST.show);
    project(film, reels.get(FIRST.scene)!, FIRST.from);
    still = canvas(WIDE, HIGH);
    inkOf(still).drawImage(world.canvas, 0, 0, WIDE, HIGH);
  }
  const w = WIDE * near, h = HIGH * near;
  g.drawImage(still, (WIDE - w) / 2, (HIGH - h) * 0.45, w, h);
}
const PARTNERS = { Claude: '#c98a00', Firecrawl: '#e8557d', Daytona: '#5b8df0', AssemblyAI: '#1f9c8c', Convex: '#ffd23f', Sentry: '#8f6fe0' } as const;
function chip(partner: keyof typeof PARTNERS, does: string, x: number, y: number, k: number, size = 44) {
  if (k <= 0) return;
  g.save();
  g.globalAlpha = clamp(k * 1.5);
  g.translate(x, y + (1 - k) * 30);
  g.textAlign = 'left';
  font(size, LOUD);
  const a = g.measureText(`${partner} `).width;
  font(size, TEXT, 700);
  const b = g.measureText(does).width, w = a + b + size * 2.1;
  rounded(-w / 2, -size * 0.85, w, size * 1.7, size * 0.4, CREAM);
  g.fillStyle = PARTNERS[partner];
  g.beginPath();
  g.roundRect(-w / 2 + size * 0.5, -size * 0.28, size * 0.56, size * 0.56, 8);
  g.fill();
  g.fillStyle = PLUM;
  font(size, LOUD);
  g.fillText(partner, -w / 2 + size * 1.4, size * 0.34);
  font(size, TEXT, 700);
  g.fillText(does, -w / 2 + size * 1.4 + a, size * 0.34);
  g.restore();
}
/** Where a point of the photo is on the screen while the film has not begun to move. */
const PHOTO = { x: 240, y: 0, w: 1440, h: HIGH };

const cards: Record<Drawn['card'], (t: number, long: number) => Promise<void> | void> = {
  async photo(t) {
    await photo(mix(1.14, 1.04, ease.out(clamp(t / 2.2))));
    const flash = 1 - ramp(t, 0, 0.45, ease.out);
    g.fillStyle = `rgba(255,255,255,${flash * 0.9})`;
    g.fillRect(0, 0, WIDE, HIGH);
    shout('Take a photo of your table.', 950, 104, ramp(t, 0.35, 0.4, ease.back));
  },
  async ask(t) {
    await photo(mix(1.04, 1, ease.both(clamp(t / 3))));
    shout('Ask it anything.', 950, 104, ramp(t, 0.1, 0.35, ease.back));
    slip('Why does toast always fall butter side down?', ramp(t, 0.1, 0.4, ease.back), 330, 90, 96, 1250, Math.floor((t - 0.45) * 26));
  },
  async cut(t) {
    await photo();
    const { view } = await hallOf(FIRST.show), who = view.photo.things, k = ramp(t, 0, 0.5);
    g.save();
    g.beginPath();
    g.rect(0, 0, WIDE, HIGH);
    for (const thing of who) outline(thing.outline);
    g.fillStyle = `rgba(30,4,18,${0.5 * k})`;
    g.fill('evenodd');
    g.restore();
    who.forEach((thing, i) => {
      const p = ramp(t, 0.25 + i * 0.22, 0.7, ease.both);
      if (p <= 0) return;
      const long = lengthOf(thing.outline);
      g.save();
      g.beginPath();
      outline(thing.outline);
      g.lineJoin = 'round';
      for (const [colour, thick] of [['rgba(40,6,22,.9)', 13], ['#fffdf6', 7]] as const) {
        g.strokeStyle = colour;
        g.lineWidth = thick;
        g.setLineDash(dashes(long * p));
        g.stroke();
      }
      g.restore();
    });
    chip('Daytona', 'cuts out everything that can act.', WIDE / 2, 960, ramp(t, 0.5, 0.35, ease.back), 54);
  },
  async wait(t, long) {
    await photo();
    g.fillStyle = `rgba(42,7,21,${0.86 * ramp(t, 0, 0.35) * (1 - ramp(t, long - 0.4, 0.4))})`;
    g.fillRect(0, 0, WIDE, HIGH);
    if (t > long - 0.35) return;
    shout('Usually 60 to 90 seconds later…', 250, 112, ramp(t, 0.1, 0.4, ease.back));
    chip('Firecrawl', 'has read the sources.', WIDE / 2, 470, ramp(t, 0.6, 0.3, ease.back), 56);
    chip('Claude', 'has written a play and checked it.', WIDE / 2, 600, ramp(t, 1.2, 0.3, ease.back), 56);
    chip('AssemblyAI', 'gives everybody a voice.', WIDE / 2, 730, ramp(t, 1.8, 0.3, ease.back), 56);
    chip('Convex', 'runs all of it, live.', WIDE / 2, 860, ramp(t, 2.4, 0.3, ease.back), 56);
  },
  /** The real screens of the app: the big one with its stage, and two phones that vote on it. */
  async vote(t) {
    velvet();
    shout('First, everybody guesses.', 92, 92, ramp(t, 0.05, 0.4, ease.back));
    const heard = [1.95, 3.35].filter((at) => t > at).length;
    await television(t, heard);
    await phone('a', t > 1.75 ? 1 : 0, 1262, ramp(t, 0.35, 0.5, ease.out), t - 1.7, 0.44);
    await phone('b', t > 3.15 ? 1 : 0, 1590, ramp(t, 0.5, 0.5, ease.out), t - 3.1, 0.575);
  },
  async learn(t) {
    velvet();
    shout('Then every phone knows who was right.', 104, 76, ramp(t, 0.05, 0.4, ease.back));
    await phone('a', 2, 560, ramp(t, 0, 0.45, ease.out), -1, 0, 390);
    await phone('b', 2, 990, ramp(t, 0.12, 0.45, ease.out), -1, 0, 390);
  },
  async answer(t, long) {
    velvet();
    const sheet = await picture('/outside/sheet.png'), w = 1010, h = (w * sheet.height) / sheet.width, k = ramp(t, 0, 0.6, ease.out);
    const y = mix(70, HIGH - h - 60, ease.both(clamp((t - 1.3) / (long - 2.2))));
    g.save();
    g.translate(110 + w / 2, y + h / 2 + (1 - k) * 900);
    g.rotate(-0.012);
    g.shadowColor = 'rgba(10,0,5,.6)';
    g.shadowBlur = 50;
    g.shadowOffsetY = 20;
    g.drawImage(sheet, -w / 2, -h / 2, w, h);
    g.restore();
    shout('Every fact has a source.', 400, 104, ramp(t, 0.7, 0.4, ease.back), 1520, 700);
    g.globalAlpha = ramp(t, 1.4, 0.4);
    g.textAlign = 'center';
    g.fillStyle = BLUSH;
    font(50, TEXT, 700);
    balanced('Plain code checks that each quote really stands on the page, word for word.', 640).forEach((l, i) => g.fillText(l, 1520, 640 + i * 64));
    g.globalAlpha = 1;
  },
  any(t) {
    velvet();
    shout('Your table. Any question.', HIGH / 2, 168, ramp(t, 0.05, 0.4, ease.back));
  },
  async work(t) {
    velvet();
    const { steps, curtain } = (await (await fetch('/shows/the-way-you-look-tonight/making.json')).json()) as Making;
    const now = clamp((t - 0.7) / 6.6) * 96, end = 96, left = 640, wide = 1130, at = (s: number) => left + (s / end) * wide;
    g.textAlign = 'center';
    font(68, SHOW);
    g.fillStyle = SUN;
    g.fillText('How the Moon film was made, in real seconds', WIDE / 2, 100);
    const high = 88, top = 200;
    ROWS.forEach(({ name, partner, of }, i) => {
      const y = top + i * high;
      g.textAlign = 'right';
      g.fillStyle = CREAM;
      font(40, LOUD);
      g.fillText(name, left - 40, y + 32);
      font(29, TEXT, 700);
      g.fillStyle = BLUSH;
      g.fillText(partner, left - 40, y + 66);
      rounded(left, y + 8, wide, 52, 10, 'rgba(255,255,255,.07)', false);
      const work = of ? bars(steps.filter((s) => of.test(s.key))) : [{ from: 0, to: Math.max(...steps.map((s) => s.to)) }];
      for (const b of work) if (now > b.from) rounded(at(b.from), y + 8, Math.max(8, at(Math.min(now, b.to)) - at(b.from)), 52, 10, PARTNERS[partner], false);
    });
    const low = top + ROWS.length * high;
    g.fillStyle = 'rgba(255,250,240,.9)';
    g.fillRect(at(now) - 2, top - 8, 4, low - top);
    g.textAlign = 'center';
    font(40, LOUD);
    g.fillStyle = CREAM;
    g.fillText(clock(now), at(now), low + 34);
    if (now >= curtain) {
      const k = ramp(now, curtain, 6, ease.back);
      chip('Sentry', 'keeps a timeline like this of every new film.', WIDE / 2, 1010, ramp(now, curtain, 5, ease.back), 44);
      g.fillStyle = SUN;
      g.fillRect(at(curtain) - 4, top - 8, 8, low - top);
      g.save();
      g.translate(at(curtain), top - 34);
      g.scale(k, k);
      font(46, LOUD);
      outlined('Curtain!', 0, 0, SUN, DARK, 12);
      g.restore();
    }
  },
  last(t) {
    velvet();
    shout('Object Lesson', 330, 212, ramp(t, 0.05, 0.45, ease.back), WIDE / 2, 1880);
    g.textAlign = 'center';
    g.globalAlpha = ramp(t, 0.6, 0.5);
    font(76, LOUD);
    g.fillStyle = CREAM;
    g.fillText('Ask anything at dinner. Your table plays the answer.', WIDE / 2, 590);
    font(54, LOUD);
    g.fillStyle = SUN;
    g.fillText('aromatic-llama-220.convex.site', WIDE / 2, 730);
    g.globalAlpha = ramp(t, 1.2, 0.5);
    font(40, TEXT, 700);
    g.fillStyle = BLUSH;
    g.fillText('Built with Convex, Firecrawl, Daytona, AssemblyAI, Sentry and Claude', WIDE / 2, 930);
    g.globalAlpha = 1;
  },
};
/** The big screen: the ballot as the app shows it, around the stage that goes on. `heard`: how many guesses are in. */
async function television(t: number, heard: number) {
  const { film, world, reels } = await hallOf(FIRST.show), top = 156, high = 660, near = 0.6;
  g.save();
  g.translate(62, 236);
  g.scale(near, near);
  rounded(-24, -24, WIDE + 48, HIGH + 48, 40, '#170309');
  g.beginPath();
  g.roundRect(0, 0, WIDE, HIGH, 18);
  g.clip();
  const ground = g.createRadialGradient(WIDE / 2, 430, 60, WIDE / 2, 430, 1250);
  ground.addColorStop(0, '#6d1839');
  ground.addColorStop(0.6, '#3a0a20');
  ground.addColorStop(1, '#1a0510');
  g.fillStyle = ground;
  g.fillRect(0, 0, WIDE, HIGH);
  world.resize(WIDE, high, SHARP);
  project(film, reels.get('guess')!, reels.get('guess')!.length + t);
  g.drawImage(world.canvas, 0, top, WIDE, high);
  world.resize(WIDE, HIGH, SHARP);
  g.drawImage(await picture(`/outside/big-${heard}.png`), 0, 0, WIDE, HIGH);
  g.restore();
}
/** A phone with one of its real screens. `since`: seconds since a finger came down at `low`, as a part of its height. */
async function phone(who: 'a' | 'b', state: number, x: number, k: number, since: number, low: number, wide = 292) {
  const screen = await picture(`/outside/phone-${who}${state}.png`), high = (wide * screen.height) / screen.width, y = 236 + (1 - k) * 900;
  rounded(x - 12, y - 12, wide + 24, high + 24, wide * 0.13, '#170309');
  g.save();
  g.beginPath();
  g.roundRect(x, y, wide, high, wide * 0.09);
  g.clip();
  g.drawImage(screen, x, y, wide, high);
  if (since > -0.25 && since < 0.45) {
    const p = clamp((since + 0.25) / 0.25), gone = clamp(since / 0.45);
    g.fillStyle = `rgba(255,255,255,${0.75 * p * (1 - gone)})`;
    g.beginPath();
    g.arc(x + wide * 0.55, y + high * low, mix(46, 20, p) + gone * 44, 0, 7);
    g.fill();
  }
  g.restore();
}
const ROWS: { name: string; partner: keyof typeof PARTNERS; of?: RegExp }[] = [
  { name: 'Running the show', partner: 'Convex' },
  { name: 'Looking at the table', partner: 'Claude', of: /^(look|gate|glance|grumble)$/ },
  { name: 'Reading', partner: 'Firecrawl', of: /^search/ },
  { name: 'Cutting out', partner: 'Daytona', of: /^cut/ },
  { name: 'Answer with proof', partner: 'Claude', of: /^sheet/ },
  { name: 'Writing the play', partner: 'Claude', of: /^script/ },
  { name: 'Trying to prove it wrong', partner: 'Claude', of: /^check/ },
  { name: 'Speaking', partner: 'AssemblyAI', of: /^voice/ },
];

// ---------------------------------------------------------------- scissors
function outline(points: readonly number[]) {
  for (let i = 0; i < points.length; i += 2) {
    const x = PHOTO.x + points[i]! * PHOTO.w, y = PHOTO.y + points[i + 1]! * PHOTO.h;
    if (i) g.lineTo(x, y);
    else g.moveTo(x, y);
  }
  g.closePath();
}
function lengthOf(points: readonly number[]): number {
  let long = 0;
  for (let i = 0; i < points.length; i += 2) {
    const j = (i + 2) % points.length;
    long += Math.hypot((points[j]! - points[i]!) * PHOTO.w, (points[j + 1]! - points[i + 1]!) * PHOTO.h);
  }
  return long;
}
/** Dashes up to a length, and nothing after it. */
function dashes(long: number): number[] {
  const all: number[] = [];
  let at = 0;
  for (; at < long; at += 34) all.push(20, 14);
  all.push(0, 1e5);
  return all;
}

window.picture = async (shot, i) => {
  const s = SHOTS[shot]!, t = i / RATE;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  if ('card' in s) await cards[s.card](t, longOf(s));
  else await piece(s, t);
  // at the end the light goes out
  const dark = shot === SHOTS.length - 1 ? ramp(t, longOf(s) - 0.8, 0.75) : 0;
  if (dark > 0) (g.fillStyle = `rgba(10,1,5,${dark})`), g.fillRect(0, 0, WIDE, HIGH);
  return out.toDataURL('image/jpeg', 0.93).split(',')[1]!;
};

/** The picture for the gallery card, which is seen three fingers wide: the table wakes up, one question, one name. */
window.card = async (second) => {
  const { film, world, reels } = await hallOf(FIRST.show);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  project(film, reels.get(FIRST.scene)!, second);
  // a little lower than in the film: nobody's face behind the question, and above it goes on as blurred as it was
  const lower = 165;
  g.drawImage(world.canvas, 0, 0, world.canvas.width, 4, 0, 0, WIDE, lower + 2);
  g.drawImage(world.canvas, 0, lower, WIDE, HIGH);
  const dusk = g.createLinearGradient(0, 640, 0, HIGH);
  dusk.addColorStop(0, 'rgba(42,7,21,0)');
  dusk.addColorStop(1, 'rgba(42,7,21,.9)');
  g.fillStyle = dusk;
  g.fillRect(0, 640, WIDE, HIGH - 640);
  slip('Why does toast always fall butter side down?', 1, 70, 50, 104, 1250);
  shout('Object Lesson', 940, 200, 1, WIDE / 2, 1880);
  return out.toDataURL('image/jpeg', 0.92).split(',')[1]!;
};

await loadFonts();
await Promise.all([`60px ${SHOW}`, `60px ${LOUD}`, `60px ${HAND}`, `700 60px ${TEXT}`, `800 60px ${TEXT}`].map((f) => document.fonts.load(f)));
document.body.dataset.ready = 'yes';
