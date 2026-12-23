import * as THREE from 'three';
import type { Cam, Cue, PaperSprite } from '../api';
import { type Subject, frame } from '../camera';
import { choiceCard, numberPlate } from '../cards';
import { textureOf } from '../canvas';
import { LIGHTS, mixLight } from '../light';
import { ease, pulse, ramp } from '../math';
import { Performance, subjectOf } from '../performance';
import { crate } from '../sets/kit';
import type { Piece } from './api';

/**
 * The film stops. Three suspects step into the light with a number each; the family votes. The scene has no end of its
 * own: the theatre keeps drawing it, with `u` running on, until the answer comes.
 */
export const guess: Piece = {
  gaps: { head: 2.6, tail: 0.6 },
  make(ctx) {
    const { film, scene } = ctx, { world } = film;
    const choices = scene.choices ?? [], narrow = world.aspect < 1;
    const soap = film.kind === 'soap', step = narrow ? 1.5 : 2.75;
    // On an upright phone the one in the middle stands on a crate, so that all three can be large.
    const raised = (i: number) => (narrow && i % 2 ? 2.5 : 0);
    const places = choices.map((_, i) => ({ x: (i - (choices.length - 1) / 2) * step, z: raised(i) ? -0.9 : 0, y: raised(i) }));
    const box = narrow ? film.hang(crate(film.table, 2.3, 2.5, 1.2)) : null;
    box?.position.set(0, 0, -0.9);
    const show = new Performance(ctx, choices.map((c) => c.who), places);
    const board = (picture: HTMLCanvasElement) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, picture.height / picture.width), new THREE.MeshBasicMaterial({ map: textureOf(picture), transparent: true, depthTest: false }));
      m.renderOrder = 20;
      return film.hang(m);
    };
    const stands = choices.map((c, i) => {
      const part = show.part(c.who), paper: PaperSprite | null = part ? null : film.paper(c.who, 2.3);
      if (paper) film.hang(paper.group);
      return { part, paper, x: places[i]!.x, y: places[i]!.y, z: places[i]!.z, wide: narrow ? 2.75 : step, t: 0.35 + i * 0.5, plate: board(numberPlate(i + 1, soap)), sign: narrow ? null : board(choiceCard(c.text)) };
    });
    const cues: Cue[] = [{ t: 0, tune: null }, ...stands.flatMap(({ t }): Cue[] => [{ t, noise: 'lamp' }, { t: t + 0.3, noise: 'thud' }]), { t: 2, noise: 'drumroll' }];
    return {
      cues,
      draw(u): Cam {
        film.set(soap ? 'gala' : 'lineup').draw(u);
        show.attention = null;
        show.pose(u);
        const subjects: Subject[] = [];
        if (box) box.visible = true;
        for (const { part, paper, x, y, z, wide, t, plate, sign } of stands) {
          const k = ramp(u, t, 0.42, ease.bounce), drop = 6.5 * (1 - k);
          let top = 2.4, belly = 0.75;
          if (part) {
            const { pose, build } = part.puppet;
            // wide things have to share the wall with two others
            pose.scale = Math.min(wide / (build.width + 0.3), 3 / (part.puppet.tall + part.puppet.hat * 0.6));
            pose.y += drop;
            pose.squash += 0.15 * pulse(u, t + 0.3, 0.3);
            pose.ry += 0.14 * Math.sin(u * 0.9 + x);
            pose.mask.lookX = 0.6 * Math.sin(u * 0.7 + x * 2);
            top = (part.puppet.tall + part.puppet.hat) * pose.scale;
            belly = (build.legs + Math.min(build.height * 0.2, build.face.y - build.face.r * 1.15)) * pose.scale;
            subjects.push({ ...subjectOf(part.puppet), feet: 0, top: y + top, half: wide / 2 });
          } else {
            paper?.set({ x, y: y + 0.1 + drop, z, k: 1, squash: 0.15 * pulse(u, t + 0.3, 0.3), rz: 0.03 * Math.sin(u + x) }, u);
            if (paper) paper.group.visible = true;
            subjects.push({ x, z, half: wide / 2, feet: 0, top: y + top, faceX: x, faceY: 1.4, faceR: 0.8 });
          }
          const show1 = ramp(u, t + 0.45, 0.3, ease.back);
          plate.visible = show1 > 0.01;
          plate.scale.setScalar(0.95 * show1);
          plate.position.set(x, y + Math.max(0.5, belly), z + 0.5);
          plate.rotation.z = 0.05 * Math.sin(u * 1.3 + x);
          if (sign) {
            const s = ramp(u, t + 0.7, 0.3, ease.back), ratio = sign.geometry.parameters.height;
            sign.visible = s > 0.01;
            sign.scale.setScalar(step * 0.95 * s);
            sign.position.set(x, 3.7, 0.3);
            sign.rotation.z = 0.02 * Math.sin(u * 1.1 + x);
            subjects.at(-1)!.top = 3.7 + (ratio * step) / 2;
          }
        }
        show.draw(u);
        mixLight(LIGHTS.day, soap ? LIGHTS.gold : LIGHTS.office, soap ? 0.6 : 0.3, world.light);
        world.light.lift = 0.12;
        world.lens.vignette = 0.4;
        const cam = frame(subjects, { size: 'full', aspect: world.aspect, push: ramp(u, 0, 6), yaw: 0.05 * Math.sin(u * 0.3) });
        return cam;
      },
    };
  },
};
