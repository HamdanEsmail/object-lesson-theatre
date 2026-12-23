import type { Header, Paper } from '@shared/types';
import type { FilmKind } from '@shared/words';
import { SHADOW } from '../../shared/words';
import type { PaperSprite, TablePhoto } from './api';
import { Bits } from './bits';
import { cutPicture, cutThing } from './cut';
import { Front } from './hud';
import { seedOf } from './math';
import type { Film, SetId } from './pieces/api';
import { placeholderPicture } from './placeholder/pictures';
import { placeholderRig } from './placeholder/rig';
import { placeholderLabel, placeholderSprite } from './placeholder/sprite';
import { Puppet } from './puppet/body';
import { Petals } from './sets/burst';
import type { StageSet } from './sets/kit';
import { lineup } from './sets/lineup';
import { office } from './sets/office';
import { tunnel } from './sets/tunnel';
import { villa } from './sets/villa';
import { TableView } from './table';
import type { World } from './world';

export interface Production extends Film {
  /** Takes everything off the stage; every picture begins with that. */
  veil(): void;
  /** Papers that were drawn while the film was already running. */
  learn(papers: readonly Paper[]): void;
  dispose(): void;
}

/** Makes everything that lives as long as the film: actors with costumes, sets, curtain, and the table they come from. */
export function produce(world: World, table: TablePhoto, o: { kind: FilmKind; header: Header; seed: number; gentle: boolean; calm: boolean }): Production {
  const { header, kind } = o;
  const papers = new Map(header.papers.map((p) => [p.id, p]));
  const roles = new Map(header.cast.map((r) => [r.id, r]));
  const things = new Map(table.things.map((t) => [t.id, t]));
  const hung = new Set<{ visible: boolean; removeFromParent(): unknown }>();

  const picture = (id: string): HTMLCanvasElement => {
    const paper = papers.get(id);
    return placeholderPicture(paper?.art ?? id, paper?.label ?? id);
  };

  const actors = new Map<string, Puppet>();
  const asleep = new Map<string, Puppet>();
  for (const role of header.cast) {
    const thing = things.get(role.body), seed = seedOf(role.id) + o.seed;
    const actor = thing
      ? new Puppet(cutThing(table.photo, thing), { wears: role.wears, cm: thing.cm, seed })
      : new Puppet(cutPicture(picture(role.body.replace('paper:', ''))), { wears: role.wears, height: 2.4, seed });
    actors.set(role.id, actor);
    if (thing) asleep.set(thing.id, actor);
  }
  actors.set(SHADOW, new Puppet(cutPicture(picture('shadow')), { wears: ['fedora'], height: 2.7, seed: 5 }));
  for (const a of actors.values()) world.scene.add(a.group);

  const view = new TableView(world, table, asleep);
  const stuff = { table, dress: header.set };
  const sets = new Map<SetId, StageSet>([
    ['lineup', lineup(stuff)], ['tunnel', tunnel(stuff, kind)], kind === 'soap' ? ['villa', villa(stuff)] : ['office', office(stuff)],
  ]);
  for (const s of sets.values()) world.scene.add(s.group);
  const bits = new Bits(), petals = new Petals(60), confetti = new Petals(130, true);
  world.scene.add(bits.group, petals.mesh, confetti.mesh);
  const front = new Front(world);
  const small = new Map<string, HTMLCanvasElement>();

  const film: Production = {
    kind, header, gentle: o.gentle, calm: o.calm, seed: o.seed, world, table, view, front, bits, petals, confetti,
    role: (id) => roles.get(id),
    actor: (id) => actors.get(id),
    set(id) {
      const found = sets.get(id) ?? [...sets.values()].at(-1)!;
      for (const s of sets.values()) s.group.visible = s === found;
      return found;
    },
    paper(id, height = 1.9): PaperSprite {
      let art = small.get(id);
      if (!art) {
        const body = things.get(roles.get(id)?.body ?? '');
        art = body ? cutThing(table.photo, body, 360).front : picture(id);
        small.set(id, art);
      }
      return placeholderSprite(art, { id, height });
    },
    label: (words) => placeholderLabel(papers.get(words)?.label ?? words),
    rig: () => placeholderRig,
    hang(thing) {
      hung.add(thing);
      world.scene.add(thing);
      return thing;
    },
    veil() {
      for (const a of actors.values()) a.group.visible = false;
      for (const n of view.naps) n.puppet.group.visible = false;
      for (const h of hung) h.visible = false;
      for (const c of world.camera.children) c.visible = false;
      for (const s of sets.values()) s.group.visible = false;
      view.hide();
      bits.clear();
      petals.mesh.visible = confetti.mesh.visible = false;
      Object.assign(world.lens, { vignette: 0.3, flash: 0, fade: 0, iris: 0 });
      world.spotlight(0);
    },
    learn(drawn) {
      for (const p of drawn) papers.set(p.id, p);
    },
    dispose() {
      for (const a of actors.values()) a.dispose();
      view.dispose();
      for (const h of hung) h.removeFromParent();
      for (const s of sets.values()) s.group.removeFromParent();
      for (const x of [bits.group, petals.mesh, confetti.mesh]) x.removeFromParent();
      front.dispose();
      world.camera.clear();
      world.afterAim.clear();
    },
  };
  film.veil();
  return film;
}
