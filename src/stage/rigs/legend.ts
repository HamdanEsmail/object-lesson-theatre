import type * as THREE from 'three';
import type { Cam, Label, PaperSprite, RigContext } from '../api';
import { ease, ramp } from '../math';
import { type Sheet, place, sheet } from './cut';
import type { Eye } from './eye';

interface Entry { art: PaperSprite; label: Label; from: number }

/** Says which of the small things is which: its picture on a round card with its name beside it. When the thing changes, so does the entry. */
export class Legend {
  private readonly entries: Entry[] = [];
  private readonly card: Sheet = sheet('<circle cx="50" cy="50" r="48" fill="#fffaf0"/><circle cx="50" cy="50" r="43" fill="#1f5478"/>', 100, 100, CARD, { rim: 0, pixels: 200 });
  constructor(private readonly ctx: RigContext, private readonly parent: THREE.Group, id: string) {
    this.card.castShadow = false;
    parent.add(this.card);
    this.turn(id, 0.3);
  }
  /** From this second on it is something else. */
  turn(id: string, from: number): void {
    const entry = { art: this.ctx.paper(id), label: this.ctx.label(id), from };
    this.parent.add(entry.art.group, entry.label.group);
    this.entries.push(entry);
  }
  /** How wide it is at second u, at size 1. */
  wide(u: number): number {
    return CARD * 0.9 + this.now(u).label.w;
  }
  private now(u: number): Entry {
    return this.entries.findLast((e) => u >= e.from) ?? this.entries[0]!;
  }
  /** Hangs with its middle at x, y, or as close to it as the picture allows. Says where the next one has room below it. */
  draw(u: number, x: number, y: number, eye: Eye, cam: Cam, o: { there?: number; tint?: string; tintK?: number } = {}): number {
    const now = this.now(u);
    for (const { art, label } of this.entries) art.group.visible = label.group.visible = false;
    const wide = this.wide(u), tag = eye.inside(x, y, Z, { w: wide, h: CARD }, cam), k = tag.k * ramp(u, now.from, 0.45, ease.back) * (o.there ?? 1);
    this.card.visible = k > 0.05;
    const below = tag.y - CARD * 1.04 * tag.k;
    if (!this.card.visible) return below;
    const size = (CARD * 0.76 * k) / Math.max(now.art.w, now.art.h), left = tag.x - (wide * k) / 2, middle = left + (CARD * k) / 2;
    place(this.card, middle, tag.y, Z - 0.03).scale.setScalar(k);
    now.art.group.visible = true;
    now.label.set({ x: left + (CARD * 0.9 + now.label.w / 2) * k, y: tag.y, z: Z - 0.06, k });
    now.art.set({ x: middle, y: tag.y - (now.art.h * size) / 2, z: Z, k: size, tint: o.tint, tintK: o.tintK }, u);
    return below;
  }
}
const CARD = 0.86, Z = 0.85;
