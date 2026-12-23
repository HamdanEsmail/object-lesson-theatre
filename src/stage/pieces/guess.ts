import * as THREE from 'three';
import type { Cam, Cue, PaperSprite } from '../api';
import { type Subject, frame } from '../camera';
import { numberPlate, signCard } from '../cards';
import { textureOf } from '../canvas';
import { LIGHTS, mixLight } from '../light';
import { ease, pulse, ramp } from '../math';
import { Performance, subjectOf } from '../performance';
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
    const step = narrow ? 2.35 : 3.5;
    const places = choices.map((_, i) => ({ x: (i - (choices.length - 1) / 2) * step, z: 0 }));
    const show = new Performance(ctx, choices.map((c) => c.who), places);
    const board = (picture: HTMLCanvasElement) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, picture.height / picture.width), new THREE.MeshBasicMaterial({ map: textureOf(picture), transparent: true, depthTest: false }));
      m.renderOrder = 20;
      return film.hang(m);
    };
    const stands = choices.map((c, i) => {
      const part = show.part(c.who), paper: PaperSprite | null = part ? null : film.paper(c.who, 2.3);
      if (paper) film.hang(paper.group);
      return { part, paper, x: places[i]!.x, t: 0.35 + i * 0.5, plate: board(numberPlate(i + 1)), sign: narrow ? null : board(signCard(c.text)) };
    });
    const cues: Cue[] = [{ t: 0, tune: null }, ...stands.flatMap(({ t }): Cue[] => [{ t, noise: 'lamp' }, { t: t + 0.3, noise: 'thud' }]), { t: 2, noise: 'drumroll' }];
    return {
      cues,
      draw(u): Cam {
        film.set('lineup').draw(u);
        show.attention = null;
        show.pose(u);
        const subjects: Subject[] = [];
        for (const { part, paper, x, t, plate, sign } of stands) {
          const k = ramp(u, t, 0.42, ease.bounce), drop = 6.5 * (1 - k);
          let top = 2.4, belly = 0.75;
          if (part) {
            const { pose, build } = part.puppet;
            // wide things have to share the wall with two others
            pose.scale = Math.min(1, (step * 0.92) / build.width, 3.1 / part.puppet.tall);
            pose.y += drop;
            pose.squash += 0.15 * pulse(u, t + 0.3, 0.3);
            pose.ry += 0.14 * Math.sin(u * 0.9 + x);
            pose.mask.lookX = 0.6 * Math.sin(u * 0.7 + x * 2);
            top = (part.puppet.tall + part.puppet.hat) * pose.scale;
            belly = (build.legs + Math.min(build.height * 0.2, build.face.y - build.face.r * 1.15)) * pose.scale;
            subjects.push({ ...subjectOf(part.puppet), feet: 0, top, half: step / 2 });
          } else {
            paper?.set({ x, y: 0.1 + drop, z: 0, k: 1, squash: 0.15 * pulse(u, t + 0.3, 0.3), rz: 0.03 * Math.sin(u + x) }, u);
            if (paper) paper.group.visible = true;
            subjects.push({ x, z: 0, half: step / 2, feet: 0, top, faceX: x, faceY: 1.4, faceR: 0.8 });
          }
          const show1 = ramp(u, t + 0.45, 0.3, ease.back);
          plate.visible = show1 > 0.01;
          plate.scale.setScalar(0.95 * show1);
          plate.position.set(x, Math.max(0.5, belly), 0.5);
          plate.rotation.z = 0.05 * Math.sin(u * 1.3 + x);
          if (sign) {
            const s = ramp(u, t + 0.7, 0.3, ease.back), ratio = sign.geometry.parameters.height;
            sign.visible = s > 0.01;
            sign.scale.setScalar(Math.min(step * 0.96, 1.15 / ratio) * s);
            sign.position.set(x, Math.max(3, top) + 0.55, 0.3);
            subjects.at(-1)!.top = Math.max(3, top) + 0.95;
          }
        }
        show.draw(u);
        mixLight(LIGHTS.day, LIGHTS.office, 0.35, world.light);
        world.lens.vignette = 0.5;
        const cam = frame(subjects, { size: 'full', aspect: world.aspect, push: ramp(u, 0, 6), yaw: 0.05 * Math.sin(u * 0.3) });
        return cam;
      },
    };
  },
};
