import * as THREE from 'three';
import type { Act, Colour, Effect, Mood as FaceMood } from '@shared/words';
import { COLOURS } from '../../shared/words';
import type { Move } from '@shared/types';
import { isLine } from '../../shared/script';
import type { Cue } from './api';
import { quoteCard, signCard, stampArt } from './cards';
import type { Subject } from './camera';
import { HOLD, hitOf } from './coverage';
import { textureOf } from './canvas';
import { ride, touch } from './contact';
import { AMOUNT, BURST, FEELING, type Fire, type Shape, affect, burn, clean, shapeAfter, stay } from './effects';
import { bigMoment } from './big-moment';
import { HudCard } from './hud';
import { type Lasting, lasting, seated } from './lasting';
import { wetOf } from './liquids';
import { type LightName, LIGHTS, mixLight, type Light } from './light';
import { clamp, ease, mix, pulse, ramp } from './math';
import { sheetOf } from './paper';
import type { Performance } from './performance';
import type { PieceContext } from './pieces/api';
import { mixFace, moodFace } from './puppet/moods';
import { type Beside, type Prop, drawProp, makeProp, resetProp } from './prop';
import { both, hold } from './puppet/pose';
import { Pinboard, type Pinned, type Thread } from './sets/pinboard';
import { type Hold, Strings } from './strings';
import { Swarm } from './swarm';
import type { TimedBeat } from './timing';

/** What the whole stage does at this moment, apart from the actors. Set back before every picture. */
export interface Mood {
  shake: number;
  flash: number;
  storm: number;
  fade: number;
  spot: { x: number; y: number; z: number; k: number } | null;
}

/** A move with its time, the way the acts need it. */
export interface Doing { verb: string; args: string[]; text: string; big: boolean; a: number; b: number; index: number }
const state = moodFace('calm'), point = new THREE.Vector3();

const NOISE: Partial<Record<Act, Cue['noise']>> = {
  enter: 'whoosh', leave: 'whoosh', jump: 'boing', faint: 'thud', slap: 'slap', show: 'pop', hide: 'flap', sign: 'pop', thunder: 'thunder', spot: 'lamp',
  pin: 'pin', clear: 'stamp', arrest: 'clang', kneel: 'thud', push: 'whoosh', give: 'flap', petals: 'sting-love', strings: 'stretch', sit: 'boing', stick: 'whoosh',
};
const FX_NOISE: Partial<Record<Effect, Cue['noise']>> = {
  grow: 'stretch', shrink: 'squeeze', swell: 'stretch', squash: 'squeeze', stretch: 'stretch', wrinkle: 'fold', fill: 'bubble', freeze: 'freeze',
  crack: 'crack', split: 'crack', sparkle: 'sparkle', multiply: 'burst', vanish: 'pop', drip: 'drip', smoke: 'sizzle', glow: 'hum', open: 'squeeze', out: 'sizzle', lit: 'pop', foam: 'bubble', bag: 'flap', drain: 'bubble', bitten: 'crack', splash: 'splash',
};

/** How one looks while doing it, unless one is just saying something. */
const LOOKS: Partial<Record<Act, FaceMood>> = { jump: 'happy', kneel: 'sad', shake: 'scared', hug: 'loving', push: 'angry', slap: 'angry', give: 'happy', arrest: 'shocked', strings: 'shocked' };

/** Whoever does one of these gets up, or lets go. */
const MOVES_AWAY = new Set(['go', 'leave', 'sit', 'stick', 'faint', 'kneel', 'hug', 'slap', 'push']);

/** What stands behind the effect: a colour, how much of it. */
const wordsOf = ({ args }: Doing): Pick<Lasting, 'amount' | 'colour'> => {
  const words = args.slice(2);
  return { amount: AMOUNT[words.find((w) => w in AMOUNT) ?? 'full']!, colour: words.find((w): w is Colour => (COLOURS as readonly string[]).includes(w)) };
};

/** The moves of the script (ACTS in shared/words.ts), laid over what the actors play anyway. */
export class Acts {
  readonly cues: Cue[] = [];
  readonly mood: Mood = { shake: 0, flash: 0, storm: 0, fade: 0, spot: null };
  private now = 0;
  private readonly doing: Doing[];
  private readonly props = new Map<string, Prop>();
  private readonly cards = new Map<number, HudCard>();
  /** Words above a head, and the stamp on whoever is cleared. */
  private readonly signs = new Map<number, THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>>();
  /** The many small ones into which a body bursts. */
  private readonly copies = new Map<number, Swarm>();
  private readonly threads = new Map<number, THREE.Mesh>();
  private readonly strings = new Map<number, Strings>();
  /** What was done to somebody in an earlier scene and has not ended with it. */
  private readonly before: Lasting[];
  /** Whose flame this scene is about, and whether it burned when the scene began. */
  private readonly fires = new Map<string, Fire & { began: boolean }>();
  /** The evidence wall, when the scene has one; without it cards hang in front of the lens. */
  readonly board: Pinboard | null = null;

  /**
   * `board`: what is pinned goes to a wall on the stage. `seats`: whoever sat on somebody in the scene before still sits there.
   * `rise`: the second at which everybody gets down again.
   */
  constructor(private readonly ctx: PieceContext, private readonly show: Performance, private readonly o: { board?: boolean; seats?: boolean; rise?: number } = {}) {
    this.doing = ctx.beats.flatMap(({ beat, a, b, index }) => (isLine(beat) ? [] : [{ verb: beat.verb, args: beat.args, text: beat.text ?? '', big: beat.big, a, b, index }]));
    if (o.board) this.board = this.pinboard();
    for (const d of this.doing) this.prepare(d);
    const sitting = [...seated(ctx.film, ctx.scene.n, this.doing)].filter(([who, on]) => o.seats && show.part(who) && show.part(on) && !this.doing.some((d) => d.verb === 'enter' && (d.args[0] === who || d.args[0] === on)));
    this.doing.unshift(...sitting.map((args, i): Doing => ({ verb: 'sit', args, text: '', big: false, a: -9, b: -8, index: -1 - i })));
    const done = this.doing.flatMap((d): Lasting[] => (d.verb === 'fx' ? [{ who: d.args[0]!, effect: d.args[1] as Effect, ...wordsOf(d) }] : []));
    this.before = lasting(ctx.film, ctx.scene.n, done);
    // Whoever is going to be blown out burns until then, with a flame of paper when the photo has none.
    for (const { who, effect } of [...this.before, ...done]) if ((effect === 'out' || effect === 'lit') && !this.fires.has(who)) this.fires.set(who, { burns: 0, out: 0, began: effect === 'out' || !!this.show.part(who)?.puppet.flame });
  }

  // ------------------------------------------------------------ before the curtain

  private prepare(d: Doing) {
    const { film } = this.ctx;
    const noise = d.verb === 'fx' ? FX_NOISE[d.args[1] as Effect] : NOISE[d.verb as Act];
    if (noise) this.cues.push({ t: hitOf(d) + (d.verb === 'faint' ? 0.7 : d.verb === 'slap' ? 0.3 : d.verb === 'clear' ? 0.25 : 0), noise });
    if (d.big) this.cues.push({ t: d.a - 0.35, noise: 'heartbeat' }, { t: d.a + 0.25, noise: 'heartbeat', gain: 1.2 }, { t: d.a + 0.8, noise: 'heartbeat', gain: 1.4 }, { t: hitOf(d) + 0.12, noise: film.gentle ? 'sparkle' : 'gasp' });
    if (d.verb === 'spot') this.cues.push({ t: d.a, noise: 'gasp', gain: 0.5 });
    const isActor = (id: string | undefined) => !!id && !!this.show.part(id);
    if (['show', 'enter', 'fx', 'jump', 'shake'].includes(d.verb) && d.args[0] && !isActor(d.args[0])) this.prop(d.args[0], d);
    if ((d.verb === 'give' || d.verb === 'strings') && d.args[1] && !isActor(d.args[1])) this.prop(d.args[1], d);
    if (d.verb === 'hide' && d.args[0]) {
      const p = this.props.get(d.args[0]);
      if (p) p.until = d.a;
    }
    if (d.verb === 'sign' && d.text) this.signs.set(d.index, this.flat(signCard(d.text), 30));
    if (d.verb === 'clear' && !film.gentle) this.signs.set(d.index, this.flat(stampArt('NOT GUILTY', '#1f8a4c'), 31));
    if (d.verb === 'strings') {
      const strings = new Strings(d.args[2] as Colour | undefined);
      film.hang(strings.group);
      this.strings.set(d.index, strings);
    }
    if (d.verb === 'fx' && d.args[1] === 'multiply') this.copy(d);
    if (d.verb === 'link' && !this.board) this.threads.set(d.index, film.hang(new THREE.Mesh(new THREE.PlaneGeometry(1, 0.09).translate(0.5, 0, 0), new THREE.MeshBasicMaterial({ color: '#e01e3c' }))));
    if (d.verb === 'pin' && !this.board) {
      const fact = this.ctx.scene.pins.find((p) => p.fact === d.args[0]);
      this.cards.set(d.index, new HudCard(film.world, quoteCard({ words: d.text, say: fact?.say ?? '', quote: fact?.quote ?? '', site: fact?.site ?? '' }, film.kind)));
    }
  }

  /** A card in the world that nothing stands in front of. */
  private flat(picture: HTMLCanvasElement, order: number) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, picture.height / picture.width), new THREE.MeshBasicMaterial({ map: textureOf(picture), transparent: true, depthTest: false }));
    mesh.renderOrder = order;
    return this.ctx.film.hang(mesh);
  }

  /** Cards from `pin`, faces of the cast, and red thread: what the script links, and from every card to whom it concerns. */
  private pinboard(): Pinboard {
    const { film, scene } = this.ctx, papers = new Map(film.header.papers.map((p) => [p.id, p]));
    const pins = this.doing.filter((d) => d.verb === 'pin').map((d): Pinned => {
      const fact = scene.pins.find((p) => p.fact === d.args[0]), paper = papers.get(d.args[0] ?? '');
      return { key: d.args[0] ?? '', words: d.text || paper?.label || '', say: fact?.say ?? '', quote: fact?.quote ?? '', site: fact?.site ?? '', a: d.a, ...(paper ? { picture: film.picture(paper.id) } : {}) };
    });
    const threads = this.doing.flatMap((d): Thread[] => {
      if (d.verb === 'link') return [{ from: d.args[0] ?? '', to: d.args[1] ?? '', a: d.a, long: 0.7 }];
      if (d.verb !== 'pin' || this.doing.some((x) => x.verb === 'link')) return [];
      const free = this.doing.find((x) => x.verb === 'clear' && x.a > d.a);
      return [{ from: d.args[0] ?? '', to: free?.args[0] ?? '?', a: d.b - 0.2, long: 0.8 }];
    });
    const suspects = film.kind === 'soap' ? [] : film.header.cast.filter((r) => film.actor(r.id)).slice(0, 5).map((r) => ({ id: r.id, name: r.name, picture: film.picture(r.id) }));
    const board = new Pinboard(film.kind, pins, suspects, threads, film.world.aspect < 1, Math.max(0, ...this.show.parts.map(({ puppet }) => puppet.tall + puppet.hat)));
    film.hang(board.group);
    return board;
  }

  private copy(d: Doing) {
    const id = d.args[0] ?? '', body = this.show.part(id)?.puppet, sprite = this.props.get(id)?.sprite, { film } = this.ctx;
    const map = body ? body.material.map : sprite && sheetOf(sprite)?.front;
    if (map) this.copies.set(d.index, new Swarm((m) => film.hang(m), map, body ? body.build : { width: sprite!.w, height: sprite!.h }, body, film.world.aspect < 1));
  }

  private prop(id: string, d: Doing) {
    if (!this.props.has(id)) this.props.set(id, makeProp(this.ctx.film, this.show, id, d, !!this.board));
  }

  /** In a shot with one actor a paper stands beside them, wherever its place is. */
  beside: Beside | null = null;
  /** The size of a paper that nobody holds. */
  loose(id: string): { w: number; h: number } | null {
    const p = this.props.get(id);
    return p && !p.at ? { w: p.shape.width, h: p.shape.height } : null;
  }

  /** Who should be in the picture while this happens. */
  subjects(t: TimedBeat): string[] {
    if (isLine(t.beat)) return [];
    const { verb, args } = t.beat as Move;
    if (verb === 'pin' && this.board) return [`pin:${args[0]}`];
    if (['light', 'thunder', 'smoke', 'petals', 'wait', 'pin'].includes(verb)) return [];
    return args.filter((id) => this.show.part(id) || this.props.has(id));
  }
  subject(id: string): Subject | null {
    if (id.startsWith('pin:')) return this.board?.subject(id.slice(4)) ?? null;
    const p = this.props.get(id);
    if (!p) {
      const s = this.show.subject(id);
      if (s && this.doing.some((d) => d.verb === 'arrest' && d.args[0] === id && this.now >= d.a)) return { ...s, half: s.half + 0.6, top: Math.max(s.top, 0.9 + this.show.part(id)!.puppet.tall) };
      if (!s) return s;
      const swarm = this.doing.find((d) => d.verb === 'fx' && d.args[0] === id && d.args[1] === 'multiply' && this.now >= hitOf(d) + 0.4);
      if (swarm) return this.copies.get(swarm.index)!.subject(s);
      // words, a flame or smoke above the head: they belong into the picture
      const above = this.signed(id, this.now) ? 0.95 : this.smokes(id) ? 0.85 : 0;
      return above ? { ...s, top: s.top + above, sign: true } : s;
    }
    const { x, y, z, width, height, scale } = p.shape, many = this.doing.some((d) => d.verb === 'fx' && d.args[0] === id && d.args[1] === 'multiply');
    const reach = many ? 1.9 : 0.25;
    return { x, z, half: (width / 2) * scale + reach, feet: Math.max(0, y - 0.2), top: y + height * scale + (many ? 1 : this.smokes(id) ? 0.85 : 0.2), faceX: x, faceY: y + (height * scale) / 2, faceR: height * scale * 0.3 };
  }

  // ------------------------------------------------------------ every picture

  /** Changes the poses that `Performance.pose` has made. */
  apply(u: number, base: LightName, into: Light): void {
    const { mood } = this, { film } = this.ctx;
    this.now = u;
    mood.shake = mood.flash = mood.storm = mood.fade = 0;
    mood.spot = null;
    mixLight(LIGHTS[base], LIGHTS[base], 0, into);
    for (const part of this.show.parts) clean(part.puppet.material.surface);
    for (const p of this.props.values()) resetProp(p, this.show, this.beside);
    for (const f of this.fires.values()) Object.assign(f, { burns: f.began ? 1 : 0, out: 0 });
    for (const l of this.before) {
      const s = this.shapeOf(l.who);
      if (!s) continue;
      if (l.effect === 'open' || l.effect === 'out' || l.effect === 'lit') affect(l.effect, s, { k: l.amount, amount: l.amount, u, since: 99, colour: l.colour, fire: this.fireOf(l.who) }, film.bits);
      else {
        stay(s.surface, l, null);
        shapeAfter(s, l);
      }
    }
    this.board?.draw(u);
    for (const d of this.doing) {
      if (d.verb === 'enter' || u >= d.a || (d.big && u >= d.a - 0.5)) this.act(d, u, clamp((u - d.a) / (d.b - d.a)), into);
      else this.hideCards(d);
    }
    for (const [who, fire] of this.fires) {
      const s = this.shapeOf(who), part = this.show.part(who);
      if (s && !part?.puppet.pose.hidden && (part || u >= this.props.get(who)!.from)) burn(s, fire, u, film.bits);
    }
    for (const p of this.props.values()) drawProp(p, u, this.doing.findLast((d) => d.verb === 'fx' && d.args[0] === p.id && u >= d.a - 0.6));
  }

  private hideCards(d: Doing) {
    this.cards.get(d.index)?.hide();
  }
  private shapeOf(id: string): Shape | null {
    const prop = this.props.get(id);
    if (prop) return prop.shape;
    const part = this.show.part(id);
    if (!part) return null;
    const { puppet } = part, { pose, build, material, flame } = puppet;
    return Object.assign(pose, {
      width: build.width, height: build.height + build.legs, stand: build.legs, hat: puppet.hat, colour: puppet.colour, wet: wetOf(this.ctx.film, id), surface: material.surface,
      top: () => puppet.where(build.face.x, build.crown + puppet.hat, point), flame: flame && { base: flame.base, at: () => puppet.where(flame.x, flame.y, point) },
    }) as unknown as Shape;
  }
  /** Whoever spoke or did something before they come in has only been away. */
  private wasHere({ args: [id], a }: Doing): boolean {
    return this.show.part(id ?? '')!.lines.some(({ timed }) => timed.a < a) || this.doing.some((d) => d.a < a && d.args[0] === id && d.verb !== 'enter');
  }
  private fireOf(id: string): Fire {
    return this.fires.get(id) ?? { burns: 0, out: 0 };
  }

  private act(d: Doing, u: number, p: number, light: Light): void {
    const { film } = this.ctx, { mood } = this;
    const who = this.show.part(d.args[0] ?? ''), other = this.show.part(d.args[1] ?? '');
    const pose = who?.puppet.pose, body = who?.puppet.build;
    const fade = 1 - ramp(u, d.b, 0.3);
    switch (d.verb as Act) {
      case 'enter': {
        if (!pose) break;
        const from = d.args[1] ?? (who!.x < 0 ? 'left' : 'right'), k = ease.out(p), back = this.wasHere(d);
        if (u < d.a) {
          if (!back) pose.hidden = true;
          break;
        }
        if (back) {
          pose.hidden = false;
          pose.x = who!.x;
        }
        if (from === 'top') pose.y += 7 * (1 - ease.bounce(p));
        else if (from === 'door') {
          pose.scale *= mix(0.4, 1, k);
          pose.z = mix(-3, pose.z, k);
        } else pose.x = mix(from === 'left' ? -9 : 9, pose.x, k);
        if (p > 0 && p < 1 && from !== 'top') pose.step = u * 13;
        break;
      }
      case 'leave': {
        if (!pose) break;
        const right = (d.args[1] ?? (who!.x < 0 ? 'left' : 'right')) !== 'left';
        pose.x = mix(pose.x, right ? 9.5 : -9.5, ease.in(p));
        if (p < 1) pose.step = u * 13;
        pose.hidden = p >= 1;
        break;
      }
      case 'go': {
        const to = other ? other.x : this.props.get(d.args[1] ?? '')?.x;
        if (!pose || to === undefined) break;
        const gap = (body!.width + (other?.puppet.build.width ?? 1)) / 2 - 0.1, side = Math.sign(pose.x - to) || 1;
        pose.x = mix(pose.x, to + side * gap, ease.soft(p));
        if (p < 1) pose.step = u * 11;
        break;
      }
      case 'turn': if (pose) pose.ry += p < 1 ? Math.PI * ramp(p, 0, 0.3) - (Math.PI - 0.55) * ramp(p, 0.72, 0.28) : 0.55; break;
      case 'jump': {
        const s = this.shapeOf(d.args[0]!);
        if (!s) break;
        s.y += 0.95 * pulse(u, d.a, d.b - d.a);
        s.squash += 0.14 * pulse(u, d.b - 0.04, 0.22) - 0.12 * pulse(u, d.a, d.b - d.a);
        break;
      }
      case 'faint': {
        if (!pose || !body) break;
        const back = this.doing.find((x) => x.verb === 'wake' && x.args[0] === d.args[0] && x.a > d.a);
        const sway = ramp(p, 0, 0.35), fall = ramp(p, 0.35, 0.4, ease.in) * (back ? 1 - ramp(u, back.a, back.b - back.a) : 1);
        const s = who!.x > 0 ? 1 : -1;
        pose.bend += 0.25 * Math.sin(p * 9) * sway * (1 - fall);
        pose.rz += s * -1.42 * fall + 0.06 * s * pulse(u, d.a + (d.b - d.a) * 0.76, 0.25);
        pose.y += (body.width / 2) * 0.74 * fall;
        pose.x -= s * (body.height / 2) * fall * -0.9;
        pose.legs = 1;
        pose.mask.open *= 1 - 0.95 * Math.max(sway * 0.6, fall);
        pose.mask.mouth = Math.max(pose.mask.mouth * (1 - fall), 0.18 * fall);
        pose.mask.browY *= 1 - 0.9 * fall;
        both(pose, body, 'high', 'hang', fall, 0.4, 0.2);
        if (fall < 0.5) hold(pose, body, s > 0 ? 1 : 0, 'brow', 'flat', sway, 1.1 * -s, 0.6);
        mood.shake += 0.14 * pulse(u, d.a + (d.b - d.a) * 0.75, 0.35);
        for (let i = 0; i < 4 && fall > 0.9; i++) {
          const q = u * 2.4 + i * 1.57, head = this.show.subject(d.args[0]!)!;
          film.bits.add('star', head.faceX + Math.cos(q) * 0.8, head.faceY + 0.85 + Math.sin(q) * 0.22, pose.z + 0.4 + Math.sin(q) * 0.3, 0.3, q);
        }
        break;
      }
      case 'wake': if (pose) pose.mask.open = Math.max(pose.mask.open, ramp(p, 0.5, 0.4)); break;
      case 'kneel':
        if (!pose || !body) break;
        pose.legs = mix(1, 0.12, ramp(p, 0, 0.6, ease.bounce));
        both(pose, body, 'clasped', 'fist', p, 0.25, 0.6, 0, 0.06 * Math.sin(u * 9));
        break;
      case 'shake': {
        const s = this.shapeOf(d.args[0]!), k = Math.sin(Math.PI * Math.min(1, p * 1.2)) * (p < 1 ? 1 : 0);
        if (!s) break;
        s.x += 0.07 * Math.sin(u * 44) * k;
        s.rz += 0.05 * Math.sin(u * 37) * k;
        s.squash += 0.05 * Math.sin(u * 29) * k;
        if (pose && k > 0.1) {
          pose.mask.wobble = 1;
          pose.mask.sweat = 1;
        }
        break;
      }
      case 'nod': if (pose) pose.curl += 0.5 * Math.max(0, Math.sin(p * Math.PI * 4)) * (p < 1 ? 1 : 0); break;
      case 'hug':
      case 'push':
      case 'slap': touch(this.show, d, u, p, fade, mood, film); break;
      case 'give': {
        const prop = this.props.get(d.args[1]!), to = this.show.part(d.args[2] ?? '');
        if (!prop || !who || !to || !body) break;
        const k = ease.soft(p), s = prop.shape, side = to.x > who.x ? 1 : -1;
        s.x = mix(who.x + side * (body.width / 2 + 0.3), to.x - side * (to.puppet.build.width / 2 + 0.3), k);
        // from hand to hand, below both faces
        const under = Math.min(...[who, to].map(({ puppet: { build: b } }) => b.legs + b.face.y - b.face.r)) - s.height * 0.55;
        s.y = Math.max(0.12, under) + 0.25 * Math.sin(Math.PI * k);
        s.z = 0.8;
        s.scale = 0.55;
        hold(pose!, body, side > 0 ? 1 : 0, 'out', 'open', fade);
        hold(to.puppet.pose, to.puppet.build, side > 0 ? 0 : 1, 'out', 'open', ramp(p, 0.4, 0.3));
        break;
      }
      case 'sit':
      case 'stick': {
        // it lasts until they go, or somebody pushes them off
        const end = this.doing.find((x) => x.a > d.a && ((x.args[0] === d.args[0] && MOVES_AWAY.has(x.verb)) || (x.verb === 'push' && x.args[1] === d.args[0])));
        const on = this.shapeOf(d.args[1]!);
        if (who && on) ride(who.puppet, on, d.verb, u - d.a, d.b - d.a, 1 - ramp(u, Math.min(end?.a ?? 1e9, this.o.rise ?? 1e9), 0.35));
        break;
      }
      case 'strings': this.stretch(d, u, p); break;
      case 'show':
        if (other && !this.props.get(d.args[0]!)) break;
        if (other) hold(other.puppet.pose, other.puppet.build, 1, 'out', 'up', ramp(p, 0, 0.4), 0.2, 0.2);
        else this.show.attention = { x: this.props.get(d.args[0]!)?.x ?? 0, y: 1.8, k: 0.9 * ramp(p, 0, 0.3) * fade };
        break;
      case 'hide': break; // see `until`
      case 'sign': this.sign(d, u, p); break;
      case 'light': {
        const how = d.args[0] as LightName;
        if (LIGHTS[how]) mixLight(light, LIGHTS[how], ramp(p, 0, 0.6), light);
        break;
      }
      case 'spot': {
        const s = this.subject(d.args[0]!), k = ramp(p, 0, 0.25);
        mixLight(light, LIGHTS.dark, k, light);
        if (s) mood.spot = { x: s.x, y: s.faceY, z: s.z, k };
        break;
      }
      case 'thunder': {
        const q = u - d.a, flash = q < 1.1 ? Math.exp(-q * 7) + (q > 0.36 ? 0.7 * Math.exp(-(q - 0.36) * 8) : 0) : 0;
        mood.storm = Math.max(mood.storm, flash);
        mood.flash = Math.max(mood.flash, film.calm ? 0 : 0.42 * flash);
        mood.shake += 0.1 * pulse(u, d.a, 0.7);
        break;
      }
      case 'smoke':
        for (let i = 0; i < 18; i++) {
          const x = ((i * 1.13 + u * (0.5 + 0.12 * (i % 3))) % 13) - 6.5, back = i % 3 === 0;
          film.bits.add('cloud', x, 0.28 + 0.1 * Math.sin(u * 1.4 + i), back ? -1.4 : 0.9 + (i % 4) * 0.2, (back ? 1.7 : 1.05 + (i % 4) * 0.16) * ramp(p, 0.02 * i, 0.4, ease.back), 0.08 * Math.sin(u + i), { wide: 1.5 });
        }
        for (let i = 0; i < 16; i++) film.bits.add('puff', ((i * 1.37 + u * 0.5) % 12) - 6, 0.4 + (i % 4) * 0.35, 0.8 + (i % 3) * 0.6, 2.4 * ramp(p, 0, 0.5));
        break;
      case 'petals': film.petals.draw(u - d.a + 1.6); film.petals.mesh.visible = true; break;
      case 'pin': {
        const card = this.cards.get(d.index), upright = film.world.aspect < 1;
        const later = this.doing.find((x) => (x.verb === 'pin' || x.verb === 'clear') && x.a > d.a), gone = later ? ramp(u, later.a, 0.3) : 0;
        card?.set({
          x: upright ? 0.5 : 0.73, y: (upright ? 0.27 : 0.42) - 0.7 * (1 - ramp(u, d.a, 0.5, ease.back)) - gone * 1.2, w: upright ? 0.86 : 0.42, tall: upright ? 0.42 : 0.66,
          rz: -0.035 + 0.012 * Math.sin(u * 1.3), k: 1 + 0.04 * pulse(u, d.a + 0.45, 0.2),
        });
        mood.shake += 0.03 * pulse(u, d.a + 0.42, 0.2);
        break;
      }
      case 'link': this.thread(d, u); break;
      case 'clear': {
        // on the one whom it concerns and on nobody else, below the face
        const slam = ramp(u, d.a + 0.05, 0.2, ease.in), stamp = this.signs.get(d.index), s = this.show.subject(d.args[0]!);
        if (stamp) stamp.visible = !!s && slam > 0.02;
        if (stamp && s) {
          stamp.scale.setScalar(Math.min(3.2, Math.max(1.9, s.half * 2.1)) * mix(3, 1, slam));
          stamp.position.set(s.x, Math.max(s.feet + 0.45, s.faceY - s.faceR * 1.25), s.z + 0.8);
          stamp.rotation.z = 0.16;
          stamp.material.opacity = slam;
        }
        mood.shake += film.calm ? 0 : 0.22 * pulse(u, d.a + 0.24, 0.35);
        if (pose) pose.squash += 0.16 * pulse(u, d.a + 0.24, 0.3);
        break;
      }
      case 'arrest':
        if (!pose || !body) break;
        both(pose, body, 'clasped', 'fist', ramp(p, 0, 0.4), 0.2, 0.7, 0.08, -0.1);
        pose.mask.browY = 0.8;
        pose.mask.brow = -0.9;
        if (!film.gentle) this.cage(d, u);
        break;
      case 'fx': this.change(d, u, p); break;
      default: break;
    }
    this.feel(d, u);
    if (d.big) bigMoment(d, u, { film, mood, light, show: this.show, subject: this.subject(d.args[0] ?? '') });
  }

  private feel(d: Doing, u: number) {
    const look = LOOKS[d.verb as Act], much = 0.85 * ramp(u, d.a, 0.2) * (1 - ramp(u, d.b + 0.5, 0.4));
    if (!look || much <= 0 || this.ctx.film.gentle) return;
    for (const id of d.verb === 'hug' ? d.args : d.args.slice(0, 1)) {
      const part = this.show.part(id);
      if (part && !part.lines.some(({ timed }) => u > timed.a - 0.3 && u < timed.b + 0.3)) mixFace(part.puppet.pose.mask, moodFace(look, state), much, part.puppet.pose.mask);
    }
  }

  /** Down it comes, and the one inside jumps. */
  private cage(d: Doing, u: number) {
    const who = this.show.part(d.args[0]!)!.puppet, { pose, build } = who, down = ramp(u, d.a + 0.1, 0.55, ease.bounce), tall = who.tall + 0.7;
    pose.y += 0.35 * pulse(u, d.a + 0.32, 0.3);
    this.ctx.film.bits.add('cage', pose.x, tall / 2 + 7.5 * (1 - down), pose.z + 0.75, tall, 0.02 * Math.sin(u * 30) * (1 - ramp(u, d.a + 0.4, 0.6)), { wide: (build.width + 1.1) / tall });
    if (!this.ctx.film.calm) this.mood.shake += 0.12 * pulse(u, d.a + 0.3, 0.3);
  }

  private change(d: Doing, u: number, p: number) {
    const s = this.shapeOf(d.args[0]!), effect = d.args[1] as Effect, { film } = this.ctx;
    if (!s) return;
    const { amount, colour } = wordsOf(d), hit = hitOf(d), long = effect === 'multiply' ? 1 : 0.5;
    // In the big moment it only trembles at first, and then it comes all at once.
    const k = d.big ? 0.1 * ramp(u, d.a, HOLD) + 0.9 * ramp(u, hit, long, ease.soft) : ramp(p, 0, 1, ease.soft);
    const since = !d.big ? u - d.a : u < hit ? BURST * 0.85 * ramp(u, d.a, HOLD, ease.in) : BURST + u - hit;
    if (d.big && u < hit) {
      const tense = ramp(u, d.a, HOLD, ease.in);
      s.x += 0.06 * Math.sin(u * 47) * tense;
      s.rz += 0.04 * Math.sin(u * 39) * tense;
      s.squash += 0.09 * tense;
    }
    affect(effect, s, { k: k * amount, amount, u, since, colour, fire: this.fireOf(d.args[0]!) }, film.bits);
    const part = this.show.part(d.args[0]!), feeling = FEELING[effect], talks = !!part?.lines.some(({ timed }) => u > timed.a && u < timed.b);
    if (part && feeling && !film.gentle) {
      const much = ramp(u, d.a, 0.3) * (1 - ramp(u, d.b + 0.8, 0.5)) * 0.9;
      if (much > 0) mixFace(part.puppet.pose.mask, moodFace(d.big && u < hit ? 'scared' : feeling, state), much, part.puppet.pose.mask);
    }
    this.copies.get(d.index)?.draw(since - BURST, u, s, amount, talks);
  }

  /** It steps up, sticks, and pulls itself away again: the strings between the two get longer and longer. */
  private stretch(d: Doing, u: number, p: number) {
    const strings = this.strings.get(d.index), a = this.show.part(d.args[0] ?? ''), b = this.shapeOf(d.args[1] ?? '');
    if (!strings || !a || !b) return;
    const pose = a.puppet.pose, side = Math.sign(pose.x - b.x) || 1, touching = b.x + side * ((a.puppet.build.width + b.width * b.scale) / 2 - 0.12);
    const come = ramp(p, 0, 0.24), far = ramp(p, 0.34, 0.66, ease.out), home = pose.x + side * 0.7;
    pose.x = mix(mix(pose.x, touching, come), home, far);
    if (p < 0.24 || (p > 0.34 && p < 1)) pose.step = u * 12;
    pose.bend += side * 0.22 * pulse(p, 0.34, 0.66);
    b.x -= side * 0.45 * far;
    b.bend += side * 0.12 * pulse(p, 0.34, 0.66);
    b.squash += 0.05 * pulse(p, 0.2, 0.2);
    strings.group.visible = p > 0.22;
    if (!strings.group.visible) return;
    const hold = (s: Pick<Shape, 'x' | 'y' | 'width' | 'height' | 'scale'>, to: number): Hold => ({ x: s.x + to * s.width * s.scale * 0.4, low: s.y + s.height * s.scale * 0.24, high: s.y + s.height * s.scale * 0.72 });
    strings.group.position.z = Math.max(pose.z, b.z) + 0.3;
    strings.draw(hold(this.shapeOf(a.id)!, -side), hold(b, side), far, u);
  }

  /** Red thread from one body to another. */
  private thread(d: Doing, u: number) {
    const line = this.threads.get(d.index), a = this.subject(d.args[0] ?? ''), b = this.subject(d.args[1] ?? '');
    if (!line || !a || !b) return;
    const k = ramp(u, d.a, 0.6, ease.out), ay = a.faceY - a.faceR * 1.1, by = b.faceY - b.faceR * 1.1;
    line.visible = k > 0.01;
    line.position.set(a.faceX, ay, 0.95);
    line.scale.x = Math.hypot(b.faceX - a.faceX, by - ay) * k;
    line.rotation.z = Math.atan2(by - ay, b.faceX - a.faceX) + 0.03 * Math.sin(u * 20) * Math.exp(-Math.max(0, u - d.b) * 4);
  }

  private sign(d: Doing, u: number, p: number) {
    const mesh = this.signs.get(d.index);
    if (!mesh) return;
    const later = this.doing.find((x) => x.verb === 'sign' && x.args[0] === d.args[0] && x.a > d.a);
    const s = this.show.subject(d.args[0] ?? '');
    const k = ramp(p, 0, 0.6, ease.pop) * (later ? 1 - ramp(u, later.a, 0.2) : 1);
    mesh.visible = !!s && k > 0.01;
    if (!s) return;
    const w = Math.min(3.4, Math.max(1.5, mesh.geometry.parameters.height ? 0.62 / mesh.geometry.parameters.height : 2));
    mesh.scale.setScalar(w * k);
    mesh.position.set(s.x, s.top + 0.42, s.z + 0.3);
    mesh.rotation.z = 0.03 * Math.sin(u * 2);
  }
  /** Something with words hangs above somebody: the camera has to leave room. */
  signed(id: string, u: number): boolean {
    const last = this.doing.findLast((d) => d.verb === 'sign' && d.args[0] === id && u >= d.a);
    return !!last?.text;
  }
  private smokes(id: string): boolean {
    return this.doing.some((d) => d.verb === 'fx' && d.args[0] === id && ['out', 'lit', 'smoke'].includes(d.args[1] ?? '') && this.now >= d.a - 0.2);
  }
  /** What hangs on the evidence wall by now, for the camera. */
  onBoard(u: number): string | null {
    const last = this.board && this.doing.findLast((d) => d.verb === 'pin' && u >= d.a - 0.1);
    return last ? `pin:${last.args[0]}` : null;
  }
  /** Whom the card concerns, when their photo hangs on the wall. */
  concerns(card: string): string | null {
    const thread = this.board?.threads.find((t) => t.it.from === card.slice(4));
    return thread && this.board?.subject(thread.it.to) ? `pin:${thread.it.to}` : null;
  }
  pinned(u: number): boolean {
    const last = this.doing.findLast((d) => (d.verb === 'pin' || d.verb === 'clear') && u >= d.a - 0.1);
    if (this.board) return false;
    return last?.verb === 'pin';
  }
}
