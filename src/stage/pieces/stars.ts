import type { Cam, Cue } from '../api';
import { between, frame, project } from '../camera';
import { starText } from '../cards';
import { parse } from '../colour';
import { poseOf } from '../character';
import { flatten } from '../flatten';
import { HudCard } from '../hud';
import { type Freeze, delayed, momentOf } from '../introductions';
import { LIGHTS, mixLight } from '../light';
import { clamp, ease, mix, pulse, ramp } from '../math';
import { Performance, subjectOf } from '../performance';
import { policeFile } from '../police-file';
import { moodFace } from '../puppet/moods';
import type { Piece, PieceContext, Staging } from './api';
import { quietStars } from './quiet';

/** Only a gentle film shows its cast in a scene of its own. In all others they are introduced one by one: see `introducing`. */
export const stars: Piece = { gaps: { head: 0.55, tail: 0.6 }, make: quietStars };

/** Things on a table are mostly brown and white, so the paper behind them brings the colour. */
const VELVETS = ['#e02a5f', '#0f9aa8', '#7a35c8', '#d98208', '#2f7fd8', '#d8431f'], NIGHTS = ['#1d6fa8', '#a3264a', '#18806a', '#b5601a', '#5b46b4', '#2f7d2f'];
/** The next colour of the row that is not the one of the star. */
const contrast = (row: readonly string[], card: number, own = '#ffffff'): string => {
  const [r, g, b] = parse(own), turned = row.map((_, i) => row[(card + i) % row.length]!);
  return turned.find((c) => {
    const [x, y, z] = parse(c);
    return Math.hypot(r - x, g - y, b - z) > 95;
  }) ?? turned[0]!;
};
/** The star jumps out of the picture, lands, and the card slams in beside the face. At the end all of it snaps back. */
const JUMP = 0.17, SLAM = 0.13, BACK = 0.15;

/**
 * Lays the cards over a scene. While one is shown the scene stands still: its picture goes flat, and in front of it the
 * newcomer holds a pose, with the star lettering or the file of the police beside them.
 */
export function introducing(ctx: PieceContext, scene: Staging, freezes: readonly Freeze[]): Staging {
  const { film } = ctx, { world, header } = film, police = film.kind === 'detective', ground = flatten(world, police);
  const things = new Map(film.table.things.map((t) => [t.id, t]));
  const cards = new Map(freezes.map((freeze) => {
    const role = film.role(freeze.role)!, thing = things.get(role.body), paper = role.body.replace('paper:', '');
    const as = thing ? `The ${thing.name}` : `A paper ${header.papers.find((p) => p.id === paper)?.label ?? paper}`;
    const seen = thing ? { photo: film.table.photo, thing } : null;
    return [freeze, {
      words: new HudCard(world, police ? policeFile(freeze.card + 1, as, role.name, role.part, seen) : starText(as, role.name, role.part, film.kind, seen)),
      show: new Performance({ ...ctx, beats: [] }, [role.id], [{ x: 0, z: 0 }], (id) => poseOf(film, id)),
      mood: moodFace(poseOf(film, role.id)), colour: contrast(police ? NIGHTS : VELVETS, freeze.card, thing?.colour), side: freeze.card % 2 ? 1 : -1,
    }];
  }));
  const cues = freezes.flatMap((f): Cue[] => {
    const from = delayed(freezes, f.at) - f.long;
    return [{ t: from, noise: police ? 'flashbulb' : 'whoosh' }, { t: from + JUMP + SLAM, noise: police ? 'stamp' : 'pop' }, { t: from + f.long - BACK, noise: 'whoosh', gain: 0.7 }];
  });
  let behind: Cam;
  return {
    ...(scene.settle ? { settle: scene.settle } : {}),
    cues: [...scene.cues.map((c) => ({ ...c, t: delayed(freezes, c.t) })), ...cues].sort((a, b) => a.t - b.t),
    draw: (t) => (behind = scene.draw(momentOf(freezes, t).u)),
    over(t) {
      const { freeze, q } = momentOf(freezes, t), card = freeze && cards.get(freeze);
      if (!freeze || !card) return null;
      const { show, words, side } = card, { puppet } = show.parts[0]!, { pose } = puppet, left = freeze.long - q;
      const was = { x: pose.x, y: pose.y, z: pose.z, scale: pose.scale }, face = subjectOf(puppet), [sx] = project(behind, world.aspect, [face.faceX, face.faceY, face.z]);
      const seen = !pose.hidden && sx > 0.02 && sx < 0.98;
      film.veil();
      const out = Math.min(ramp(q, 0, JUMP, ease.out), ramp(left, 0, BACK, ease.out)), narrow = world.aspect < 1;
      show.attention = null;
      show.pose(HELD);
      Object.assign(pose.mask, { open: card.mood.open, lookX: 0, lookY: 0 });
      pose.ry += side * -0.14;
      if (seen) for (const k of ['x', 'y', 'z', 'scale'] as const) pose[k] = mix(was[k], pose[k], out);
      else pose.y -= 5 * (1 - out); // somebody else is in the picture: up like a jack-in-the-box
      pose.squash += 0.2 * pulse(q, JUMP - 0.04, 0.2) - 0.08 * pulse(q, JUMP + 0.16, 0.2);
      const star = { ...subjectOf(puppet), x: 0, z: 0, feet: 0, top: puppet.tall + puppet.hat, faceX: puppet.build.face.x };
      if (narrow) star.top *= police ? 1.78 : 1.66;
      const at = frame([star], { size: narrow ? 'full' : 'medium', aspect: world.aspect, tall: world.size.h, push: clamp(q / freeze.long), lead: narrow ? 0 : side });
      show.draw(HELD);

      const slam = ramp(q, JUMP, SLAM, ease.in), away = 1 - ramp(left, 0, BACK * 0.8, ease.out);
      words.set({
        x: (narrow ? 0.5 : side < 0 ? 0.275 : 0.725) + away * side * -0.7, y: narrow ? (police ? 0.225 : 0.24) : 0.44, w: narrow ? 0.88 : 0.46, tall: narrow ? 0.42 : police ? 0.7 : 0.84,
        alpha: ramp(q, JUMP, SLAM * 0.5), k: mix(2.4, 1, slam) * (1 - 0.06 * pulse(q, JUMP + SLAM, 0.16)), rz: mix(-0.22, -0.03, slam),
      });
      ground.set({ colour: card.colour, k: film.calm ? 1 : out, x: narrow ? 0 : side * -0.42, y: narrow ? -0.35 : 0.05, turn: 0.05 * q });
      mixLight(LIGHTS.burst, LIGHTS.burst, 0, world.light);
      world.lens.vignette = 0.12;
      world.lens.flash = film.calm ? 0 : (police ? 0.8 : 0.55) * Math.exp(-q * 11) + 0.25 * Math.exp(-left * 16);
      const cam = seen ? between(behind, at, out) : at, shake = film.calm ? 0 : 0.07 * pulse(q, JUMP + SLAM, 0.2);
      return { ...cam, p: [cam.p[0], cam.p[1] + shake * Math.sin(q * 70), cam.p[2]] };
    },
  };
}
/** The second of their pose: nobody blinks in a photograph. */
const HELD = 1.32;
