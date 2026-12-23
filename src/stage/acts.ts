import * as THREE from 'three';
import type { Act, Colour, Effect } from '@shared/words';
import { COLOURS } from '../../shared/words';
import type { Move } from '@shared/types';
import { isLine } from '../../shared/script';
import type { Cue, PaperSprite } from './api';
import { quoteCard, signCard, stampArt } from './cards';
import type { Subject } from './camera';
import { textureOf } from './canvas';
import { AMOUNT, type Shape, affect, clean } from './effects';
import { HudCard } from './hud';
import { type LightName, LIGHTS, mixLight, type Light } from './light';
import { clamp, ease, mix, pulse, ramp } from './math';
import type { Surface } from './paper-material';
import type { Performance } from './performance';
import type { PieceContext } from './pieces/api';
import { mixFace, moodFace } from './puppet/moods';
import { both, hold } from './puppet/pose';
import type { TimedBeat } from './timing';

const stung = moodFace('hurt');

/** What the whole stage does at this moment, apart from the actors. Set back before every picture. */
export interface Mood {
  shake: number;
  flash: number;
  storm: number;
  fade: number;
  spot: { x: number; y: number; z: number; k: number } | null;
}

interface Doing { verb: string; args: string[]; text: string; big: boolean; a: number; b: number; index: number }
interface Prop { id: string; sprite: PaperSprite; shape: Shape; from: number; until: number; at: string | null; x: number; y: number; size: number }

const NOISE: Partial<Record<Act, Cue['noise']>> = {
  enter: 'whoosh', leave: 'whoosh', jump: 'boing', faint: 'thud', slap: 'slap', show: 'pop', hide: 'flap', sign: 'pop', thunder: 'thunder', spot: 'lamp',
  pin: 'pin', clear: 'stamp', arrest: 'handcuffs', kneel: 'thud', push: 'whoosh', give: 'flap', petals: 'sting-love',
};
const FX_NOISE: Partial<Record<Effect, Cue['noise']>> = {
  grow: 'stretch', shrink: 'squeeze', swell: 'stretch', squash: 'squeeze', stretch: 'stretch', wrinkle: 'fold', fill: 'bubble', freeze: 'freeze',
  crack: 'crack', split: 'crack', sparkle: 'sparkle', multiply: 'burst', vanish: 'pop', drip: 'drip', smoke: 'sizzle', glow: 'hum',
};

/** The moves of the script (ACTS in shared/words.ts), laid over what the actors play anyway. */
export class Acts {
  readonly cues: Cue[] = [];
  readonly mood: Mood = { shake: 0, flash: 0, storm: 0, fade: 0, spot: null };
  private now = 0;
  private readonly doing: Doing[];
  private readonly props = new Map<string, Prop>();
  private readonly cards = new Map<number, HudCard>();
  private readonly signs = new Map<number, THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>>();

  constructor(private readonly ctx: PieceContext, private readonly show: Performance) {
    this.doing = ctx.beats.flatMap(({ beat, a, b, index }) => (isLine(beat) ? [] : [{ verb: beat.verb, args: beat.args, text: beat.text ?? '', big: beat.big, a, b, index }]));
    for (const d of this.doing) this.prepare(d);
  }

  // ------------------------------------------------------------ before the curtain

  private prepare(d: Doing) {
    const { film } = this.ctx;
    const noise = d.verb === 'fx' ? FX_NOISE[d.args[1] as Effect] : NOISE[d.verb as Act];
    if (noise) this.cues.push({ t: d.a + (d.verb === 'faint' ? 0.7 : d.verb === 'slap' ? 0.3 : d.verb === 'clear' ? 0.25 : 0), noise });
    if (d.verb === 'spot') this.cues.push({ t: d.a, noise: 'gasp', gain: 0.5 });
    const isActor = (id: string | undefined) => !!id && !!this.show.part(id);
    if (['show', 'enter', 'fx', 'jump', 'shake'].includes(d.verb) && d.args[0] && !isActor(d.args[0])) this.prop(d.args[0], d);
    if (d.verb === 'give' && d.args[1]) this.prop(d.args[1], d);
    if (d.verb === 'hide' && d.args[0]) {
      const p = this.props.get(d.args[0]);
      if (p) p.until = d.a;
    }
    if (d.verb === 'sign' && d.text) {
      const picture = signCard(d.text);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, picture.height / picture.width), new THREE.MeshBasicMaterial({ map: textureOf(picture), transparent: true, depthTest: false }));
      mesh.renderOrder = 30;
      this.signs.set(d.index, film.hang(mesh));
    }
    if (d.verb === 'pin') {
      const fact = this.ctx.scene.pins.find((p) => p.fact === d.args[0]);
      this.cards.set(d.index, new HudCard(film.world, quoteCard(d.text, fact?.quote ?? '', fact?.site ?? '', film.kind)));
    }
    if (d.verb === 'clear') this.cards.set(d.index, new HudCard(film.world, stampArt('NOT GUILTY', '#1f8a4c')));
  }

  private prop(id: string, d: Doing) {
    if (this.props.has(id)) return;
    const { film } = this.ctx;
    const at = d.verb === 'show' && d.args[1] ? d.args[1] : null;
    const size = at ? 0.95 : 1.9;
    const sprite = film.paper(id, size);
    film.hang(sprite.group);
    const blank = { value: 0 };
    const surface: Surface = {
      tint: { value: new THREE.Vector4() }, fill: { value: new THREE.Vector4() }, frost: { ...blank }, wrinkle: { ...blank }, crack: { ...blank },
      vanish: { ...blank }, glow: { ...blank }, half: { ...blank }, time: { ...blank },
    };
    const people = this.show.parts, right = Math.max(0, ...people.map((p) => p.x + p.puppet.build.width / 2));
    this.props.set(id, {
      id, sprite, at, size, from: d.verb === 'fx' ? d.a - 0.5 : d.a, until: Infinity,
      // beside the people; on an upright phone above them
      ...(film.world.aspect < 1 && people.length ? { x: 0, y: Math.max(...people.map((p) => p.puppet.tall + p.puppet.hat)) + 0.35 } : { x: people.length ? right + 0.5 + sprite.w / 2 : 0, y: people.length ? 0.35 : 0.6 }),
      shape: { x: 0, y: 0, z: 0, ry: 0, rz: 0, scale: 1, squash: 0, bend: 0, curl: 0, puff: 0, ripple: 0, width: sprite.w, height: sprite.h, surface },
    });
  }

  /** Who should be in the picture while this happens. */
  subjects(t: TimedBeat): string[] {
    if (isLine(t.beat)) return [];
    const { verb, args } = t.beat as Move;
    if (['light', 'thunder', 'smoke', 'petals', 'wait', 'pin', 'link'].includes(verb)) return [];
    return args.filter((id) => this.show.part(id) || this.props.has(id));
  }
  subject(id: string): Subject | null {
    const p = this.props.get(id);
    if (!p) {
      const s = this.show.subject(id);
      return s && this.signed(id, this.now) ? { ...s, top: s.top + 0.95 } : s;
    }
    const { x, y, z, width, height, scale } = p.shape, many = this.doing.some((d) => d.verb === 'fx' && d.args[0] === id && d.args[1] === 'multiply');
    const reach = many ? 2.2 : 0.25;
    return { x, z, half: (width / 2) * scale + reach, feet: Math.max(0, y - 0.2), top: y + height * scale + (many ? 1.6 : 0.2), faceX: x, faceY: y + (height * scale) / 2, faceR: (height * scale) / 2 };
  }

  // ------------------------------------------------------------ every picture

  /** Changes the poses that `Performance.pose` has made. */
  apply(u: number, base: LightName, into: Light): void {
    const { mood } = this;
    this.now = u;
    mood.shake = mood.flash = mood.storm = mood.fade = 0;
    mood.spot = null;
    mixLight(LIGHTS[base], LIGHTS[base], 0, into);
    for (const part of this.show.parts) clean(part.puppet.material.surface);
    for (const p of this.props.values()) this.resetProp(p);
    for (const d of this.doing) {
      if (d.verb === 'enter' || u >= d.a) this.act(d, u, clamp((u - d.a) / (d.b - d.a)), into);
      else this.hideCards(d);
    }
    for (const p of this.props.values()) this.drawProp(p, u);
  }

  private hideCards(d: Doing) {
    this.cards.get(d.index)?.hide();
  }
  private resetProp(p: Prop) {
    const s = p.shape;
    const holder = p.at ? this.show.part(p.at) : undefined;
    s.x = holder ? holder.x + holder.puppet.build.width / 2 + 0.35 : p.x;
    s.y = holder ? holder.puppet.build.face.y : p.y;
    s.z = holder ? 0.7 : 0.5;
    s.ry = s.rz = s.squash = s.bend = s.curl = s.puff = s.ripple = 0;
    s.scale = 1;
    clean(s.surface);
  }
  private drawProp(p: Prop, u: number) {
    const s = p.shape, k = ramp(u, p.from, 0.4, ease.pop) * (1 - ramp(u, p.until, 0.3));
    const [r, g, b, much] = s.surface.fill.value.w > 0.01 ? s.surface.fill.value.toArray() : s.surface.tint.value.toArray();
    const inner = p.sprite.group as THREE.Group;
    p.sprite.set({
      x: s.x, y: s.y + 0.05 * Math.sin(u * 2.2), z: s.z, ry: s.ry, rz: s.rz + 0.04 * Math.sin(u * 1.7), k: Math.max(0, k * s.scale),
      squash: clamp(s.squash - s.puff * 0.1, -1, 1), bend: s.bend, curl: s.curl, glow: s.surface.glow.value, alpha: 1 - clamp(s.surface.vanish.value),
      tint: `#${new THREE.Color(r, g, b).getHexString()}`, tintK: clamp(much ?? 0), hidden: k <= 0.001,
    }, u);
    inner.visible = inner.visible && k > 0.001;
  }

  private shapeOf(id: string): Shape | null {
    const prop = this.props.get(id);
    if (prop) return prop.shape;
    const part = this.show.part(id);
    if (!part) return null;
    const { pose, build, material } = part.puppet;
    return Object.assign(pose, { width: build.width, height: build.height + build.legs, surface: material.surface }) as unknown as Shape;
  }

  private act(d: Doing, u: number, p: number, light: Light): void {
    const { film } = this.ctx, { mood } = this;
    const who = this.show.part(d.args[0] ?? ''), other = this.show.part(d.args[1] ?? '');
    const pose = who?.puppet.pose, body = who?.puppet.build;
    const fade = 1 - ramp(u, d.b, 0.3);
    switch (d.verb as Act) {
      case 'enter': {
        if (!pose) break;
        const from = d.args[1] ?? (who!.x < 0 ? 'left' : 'right'), k = ease.out(p);
        if (u < d.a) pose.hidden = true;
        else if (from === 'top') pose.y += 7 * (1 - ease.bounce(p));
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
      case 'slap': this.contact(d, u, p, fade); break;
      case 'give': {
        const prop = this.props.get(d.args[1]!), to = this.show.part(d.args[2] ?? '');
        if (!prop || !who || !to || !body) break;
        const k = ease.soft(p), s = prop.shape, side = to.x > who.x ? 1 : -1;
        s.x = mix(who.x + side * (body.width / 2 + 0.3), to.x - side * (to.puppet.build.width / 2 + 0.3), k);
        s.y = body.face.y * 0.8 + 0.6 * Math.sin(Math.PI * k);
        s.z = 0.8;
        s.scale = 0.55;
        hold(pose!, body, side > 0 ? 1 : 0, 'out', 'open', fade);
        hold(to.puppet.pose, to.puppet.build, side > 0 ? 0 : 1, 'out', 'open', ramp(p, 0.4, 0.3));
        break;
      }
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
        for (let i = 0; i < 16; i++) film.bits.add('puff', ((i * 1.37 + u * 0.5) % 12) - 6, 0.4 + (i % 4) * 0.35, 0.8 + (i % 3) * 0.6, 2.4 * ramp(p, 0, 0.5));
        break;
      case 'petals': film.petals.draw(u); film.petals.mesh.visible = true; break;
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
      case 'link': break; // red thread: comes with the board
      case 'clear': {
        const slam = ramp(u, d.a + 0.05, 0.2, ease.in);
        this.cards.get(d.index)?.set({ x: 0.5, y: 0.7, w: film.world.aspect < 1 ? 0.8 : 0.42, k: mix(3, 1, slam) * (slam > 0.02 ? 1 : 0), rz: 0.16, alpha: slam * (1 - ramp(u, d.b + 1.4, 0.3)) });
        mood.shake += film.calm ? 0 : 0.22 * pulse(u, d.a + 0.24, 0.35);
        if (pose) pose.squash += 0.16 * pulse(u, d.a + 0.24, 0.3);
        break;
      }
      case 'arrest':
        if (!pose || !body) break;
        both(pose, body, 'clasped', 'fist', ramp(p, 0, 0.4), 0.2, 0.7, 0.08, -0.1);
        pose.mask.browY = 0.8;
        pose.mask.brow = -0.9;
        break;
      case 'fx': {
        const s = this.shapeOf(d.args[0]!);
        if (!s) break;
        const words = d.args.slice(2), amount = AMOUNT[words.find((w) => w in AMOUNT) ?? 'full']!;
        affect(d.args[1] as Effect, s, ramp(p, 0, 1, ease.soft) * amount, u, film.bits, words.find((w): w is Colour => (COLOURS as readonly string[]).includes(w)), u - d.a);
        break;
      }
      default: break;
    }
    if (d.big) {
      const s = this.subject(d.args[0] ?? '');
      if (s) this.show.attention = { x: s.x, y: s.faceY, k: ramp(u, d.a - 0.3, 0.3) * (1 - ramp(u, d.b + 0.6, 0.4)) };
    }
  }

  /** Two bodies touch: a hug, a push, a slap. */
  private contact(d: Doing, u: number, p: number, fade: number) {
    const a = this.show.part(d.args[0] ?? ''), b = this.show.part(d.args[1] ?? '');
    if (!a || !b) return;
    const pa = a.puppet.pose, pb = b.puppet.pose, ba = a.puppet.build, bb = b.puppet.build;
    const side = b.x > a.x ? 1 : -1, near = side > 0 ? 1 : 0;
    // whoever stands between them gets out of the way
    const come = ramp(p, 0, 0.35) * fade;
    for (const c of this.show.parts) if ((c.x - a.x) * (c.x - b.x) < 0) c.puppet.pose.x = mix(c.puppet.pose.x, a.x + side * 0.2, come);
    const gap = (ba.width + bb.width) / 2;
    pa.x = mix(pa.x, b.x - side * (gap + (d.verb === 'hug' ? -0.35 : 0.1)), come);
    if (d.verb === 'hug') {
      both(pa, ba, 'front', 'open', come, 0.4, 0.4, 0.2);
      both(pb, bb, 'front', 'open', come, 0.4, 0.4, 0.1);
      pa.bend += side * 0.16 * come;
      pb.bend -= side * 0.16 * come;
      return;
    }
    const hit = u - (d.a + 0.3 * (d.b - d.a) + 0.08);
    const swing = ramp(p, 0.1, 0.18), through = ramp(p, 0.28, 0.12, ease.in);
    // small ones have to jump to reach a tall face
    const lift = Math.max(0, bb.face.y + bb.legs - ba.face.y - ba.legs);
    pa.y += lift * swing * (1 - ramp(p, 0.55, 0.25, ease.in));
    hold(pa, ba, near, 'high', 'open', swing * (1 - through) * fade, 0.3 * side, 0.4);
    hold(pa, ba, near, 'out', d.verb === 'push' ? 'claw' : 'open', through * fade, d.verb === 'push' ? 0 : 0.5 * side, 0.1, side * 0.25);
    pa.bend += side * (0.3 * through - 0.15 * swing) * fade;
    if (hit < 0) return;
    const blow = Math.exp(-hit * 2.6) * Math.min(1, hit * 14);
    pb.bend += side * (0.6 * blow + 0.08 * Math.sin(hit * 16) * Math.exp(-hit * 2));
    pb.twist += side * 0.5 * blow;
    mixFace(pb.mask, moodFace(d.verb === 'slap' ? 'hurt' : 'shocked', stung), clamp(hit * 9), pb.mask);
    pb.mask.open = Math.max(pb.mask.open, 1.1 * blow);
    pb.mask.lookX = side * 0.7 * blow;
    pb.mask.wobble = 1;
    if (d.verb === 'push') pb.x += side * 1.1 * ramp(hit, 0, 0.5, ease.out);
    this.mood.shake += this.ctx.film.calm ? 0 : 0.18 * pulse(hit, 0, 0.3);
    const head = this.show.subject(b.id);
    if (!head) return;
    for (let i = 0; i < 6 && hit < 0.6; i++) {
      const q = (i / 6) * 6.28, far = 0.3 + hit * 2.6;
      this.ctx.film.bits.add('star', head.faceX - side * head.faceR + Math.cos(q) * far, head.faceY + Math.sin(q) * far, pb.z + 0.6, 0.34 * (1 - hit / 0.6), q);
    }
  }

  private sign(d: Doing, u: number, p: number) {
    const mesh = this.signs.get(d.index);
    if (!mesh) return;
    const later = this.doing.find((x) => x.verb === 'sign' && x.args[0] === d.args[0] && x.a > d.a);
    const s = this.subject(d.args[0] ?? '');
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
  pinned(u: number): boolean {
    const last = this.doing.findLast((d) => (d.verb === 'pin' || d.verb === 'clear') && u >= d.a - 0.1);
    return last?.verb === 'pin';
  }
}
