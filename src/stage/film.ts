import type { Mesh, MeshBasicMaterial, Object3D } from 'three';
import type { Header, Paper, Role } from '@shared/types';
import type { FilmKind } from '@shared/words';
import type { RigId } from '../../shared/rigs';
import { ARTS, SHADOW } from '../../shared/words';
import type { PaperSprite, TablePhoto } from './api';
import { Bits } from './bits';
import { type Steps, atOnce } from './chores';
import { cutPicture, cutThing } from './cut';
import { clean, stay } from './effects';
import { Front } from './front';
import { doneBefore } from './lasting';
import { seedOf } from './math';
import type { Film, SetId } from './pieces/api';
import { makeLabel, makeSprite, paperPicture, sheetFrom } from './paper';
import { RIG_MAKERS } from './rigs';
import { samples } from './rigs/samples';
import { Puppet } from './puppet/body';
import { Petals } from './sets/burst';
import type { StageSet } from './sets/kit';
import { gala } from './sets/gala';
import { lineup } from './sets/lineup';
import { roomOf } from './sets/places';
import { tunnel } from './sets/tunnel';
import { TableView } from './table';
import { type World, scrap } from './world';

/** Everything that was hung up for one scene. */
export type Props = Set<Object3D>;

export interface Production extends Film {
  /** The number of the scene that is being drawn. `veil` gives everybody the looks that they have by then. */
  now: number;
  /** Papers that were drawn while the film was already running. */
  learn(papers: readonly Paper[]): void;
  /** Cuts out a paper that will be needed. Words that are no paper cost nothing. */
  cut(id: string): void;
  /** The light of the place that is shown right now. */
  tone(u: number): void;
  /** Does something, and whatever is hung up meanwhile belongs to `props`. */
  during<T>(props: Props, job: () => T): T;
  /** Everything that all scenes share goes to the graphics card, and the page forgets the painted walls: phones have little room for them. */
  sending(): Steps<void>;
  /** The scene is over: its props leave the stage and the memory. */
  strike(props: Props): void;
  dispose(): void;
}

export interface FilmOptions { kind: FilmKind; header: Header; seed: number; gentle: boolean; calm: boolean }
export const produce = (world: World, table: TablePhoto, o: FilmOptions): Production => atOnce(producing(world, table, o));

/** Makes everything that lives as long as the film: actors with costumes, sets, curtain, and the table they come from. */
export function* producing(world: World, table: TablePhoto, o: FilmOptions): Steps<Production> {
  const { header, kind } = o;
  const papers = new Map(header.papers.map((p) => [p.id, p]));
  const roles = new Map(header.cast.map((r) => [r.id, r]));
  const things = new Map(table.things.map((t) => [t.id, t]));
  const hung: Props = new Set();
  let mine: Props | null = null;

  const picture = (id: string): HTMLCanvasElement => paperPicture(id, papers.get(id));

  const actors = new Map<string, Puppet>();
  const asleep = new Map<string, Puppet>();
  const paperOf = (role: Role) => role.body.replace('paper:', '');
  const dressed = (role: Role): Puppet => {
    const thing = things.get(role.body), seed = seedOf(role.id) + o.seed;
    const actor = thing
      ? new Puppet(cutThing(table.photo, thing), { wears: role.wears, cm: thing.cm, seed, gentle: o.gentle })
      : new Puppet(cutPicture(picture(paperOf(role))), { wears: role.wears, height: 2.4, seed, gentle: o.gentle });
    actor.group.visible = false;
    return actor;
  };
  for (const role of header.cast) {
    const thing = things.get(role.body), actor = dressed(role);
    actors.set(role.id, actor);
    if (thing) asleep.set(thing.id, actor);
    yield;
  }
  actors.set(SHADOW, new Puppet(cutPicture(picture('shadow')), { wears: ['fedora'], height: 2.7, seed: 5 }));
  for (const a of actors.values()) world.scene.add(a.group);
  yield;
  const view = new TableView(world, table, asleep);
  view.hide();
  for (const n of view.naps) n.puppet.group.visible = false;
  yield;
  const moonless = [...header.cast.map((r) => `${r.body} ${r.part} ${r.really ?? ''}`), ...header.papers.map((p) => `${p.id} ${p.art ?? ''} ${p.label}`)].some((words) => /\bmoon\b/i.test(words));
  const stuff = { table, dress: { ...header.set, ...(o.gentle ? { time: 'evening' as const } : {}), moonless }, gentle: o.gentle, calm: o.calm };
  const sets = new Map<SetId, StageSet>();
  // The pieces ask for the room of their film. Which one that is was decided by the writer; only that one is built.
  const room = () => roomOf(header.set.place, kind)(stuff);
  const makers: [SetId, () => StageSet][] = kind === 'soap' ? [['gala', () => gala(stuff)], ['villa', room]] : [['lineup', () => lineup(stuff)], ['office', room]];
  for (const [id, make] of [['tunnel', () => tunnel(stuff, kind)] as const, ...makers]) {
    const s = make();
    s.group.visible = false;
    sets.set(id, s);
    world.scene.add(s.group);
    yield;
  }
  const bits = new Bits(), petals = new Petals(60), confetti = new Petals(130, true);
  world.scene.add(bits.group, petals.mesh, confetti.mesh);
  const front = new Front(world, kind);
  const small = new Map<string, HTMLCanvasElement>();

  const film: Production = {
    now: 0, kind, header, gentle: o.gentle, calm: o.calm, seed: o.seed, world, table, view, front, bits, petals, confetti,
    role: (id) => roles.get(id),
    actor: (id) => actors.get(id),
    set(id) {
      const found = sets.get(id) ?? [...sets.values()].at(-1)!;
      for (const s of sets.values()) s.group.visible = s === found;
      return found;
    },
    picture(id) {
      let art = small.get(id);
      if (!art) {
        const body = things.get(roles.get(id)?.body ?? '');
        art = body ? cutThing(table.photo, body, 360).front : picture((roles.get(id)?.body ?? id).replace('paper:', ''));
        small.set(id, art);
      }
      return art;
    },
    paper: (id, height = 1.9): PaperSprite => makeSprite(film.picture(id), { id, height }),
    label: (words) => makeLabel(papers.get(words)?.label ?? roles.get(words)?.really ?? roles.get(words)?.name ?? (ARTS as Record<string, string>)[words] ?? words),
    rig: (id) => RIG_MAKERS[id as RigId],
    hang(thing) {
      hung.add(thing);
      mine?.add(thing);
      world.scene.add(thing);
      return thing;
    },
    veil() {
      for (const a of actors.values()) {
        a.group.visible = false;
        clean(a.material.surface);
      }
      for (const l of doneBefore(film, film.now)) {
        const a = actors.get(l.who);
        if (a) stay(a.material.surface, l, a.flame);
      }
      for (const n of view.naps) n.puppet.group.visible = false;
      for (const h of hung) h.visible = false;
      for (const c of world.camera.children) c.visible = false;
      for (const s of sets.values()) s.group.visible = false;
      view.hide();
      bits.clear();
      petals.mesh.visible = confetti.mesh.visible = false;
      Object.assign(world.lens, { vignette: 0.3, flash: 0, fade: 0, iris: 0, eye: [0, 0] });
      world.spotlight(0);
      world.bars = 0;
    },
    learn(drawn) {
      for (const p of drawn) {
        if (papers.get(p.id)?.svg === p.svg) continue;
        papers.set(p.id, p);
        small.delete(p.id);
        // Until now this role was played by a seal with its name on it.
        const role = header.cast.find((r) => r.body === `paper:${p.id}`), before = role && actors.get(role.id);
        if (!role || !before) continue;
        small.delete(role.id);
        const actor = dressed(role);
        actors.set(role.id, actor);
        world.scene.add(actor.group);
        world.scene.remove(before.group);
        before.dispose();
      }
    },
    painted(id) {
      const role = roles.get(id), paper = role ? paperOf(role) : id;
      return things.has(role?.body ?? '') || paper in ARTS || !!papers.get(paper)?.svg || (papers.get(paper)?.art ?? '') in ARTS;
    },
    cut(id) {
      if (papers.has(id) || roles.has(id) || id in ARTS) sheetFrom(film.picture(id));
    },
    tone(u) {
      for (const s of sets.values()) if (s.group.visible) s.tone?.(world, u);
    },
    during(props, job) {
      const before = mine, cards = world.camera.children.length;
      mine = props;
      try {
        return job();
      } finally {
        mine = before;
        const { children } = world.camera;
        for (let i = cards; i < children.length; i++) if (!children[i]!.userData.stays) props.add(children[i]!);
      }
    },
    *sending() {
      yield* world.warming([world.scene]);
      for (const sample of samples()) yield* world.trying(sample);
      for (const s of sets.values()) {
        s.group.traverse((o) => {
          const picture = ((o as Mesh).material as MeshBasicMaterial | undefined)?.map?.image as HTMLCanvasElement | undefined;
          if (picture) picture.width = picture.height = 0;
        });
      }
    },
    strike(props) {
      for (const p of props) hung.delete(p);
      world.strike(props);
      props.clear();
    },
    dispose() {
      for (const a of actors.values()) a.dispose();
      view.dispose();
      front.dispose();
      for (const x of [...hung, ...[...sets.values()].map((s) => s.group), bits.group, petals.mesh, confetti.mesh, ...world.camera.children]) scrap(x);
      world.afterAim.clear();
    },
  };
  film.veil();
  return film;
}
