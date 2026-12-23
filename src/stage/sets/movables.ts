import * as THREE from 'three';
import type { TablePhoto } from '../api';
import { DESK, candles, desk, hangingLamp, telephone } from './furniture';
import { type SetState, at, flat, glowPicture } from './kit';

/** What a scene may ask for in any place: the desk with a lamp to read by, the telephone, the lamp of the interrogation, the candles. */
export function movables(table: TablePhoto, lamp: HTMLCanvasElement, cloth?: HTMLCanvasElement): { group: THREE.Group; draw(t: number, o: SetState): void } {
  const group = new THREE.Group(), counter = desk(table, cloth), hanging = hangingLamp(), phone = telephone(), stand = new THREE.Group();
  stand.add(at(flat(lamp, 0.95), 0, 1.72, 0.4), at(flat(glowPicture(), 3.4, { glow: true }), 0, 1.8, 0.45));
  counter.add(stand);
  const lights = [-1, 1].map(() => candles());
  group.add(counter, hanging.group, phone.group, ...lights.map((c) => c.group));
  return {
    group,
    draw(t, o) {
      counter.visible = o.desk ?? false;
      stand.visible = o.reading !== undefined;
      stand.position.x = o.reading ?? 0;
      phone.group.visible = o.phone !== undefined;
      phone.group.position.set(o.phone?.x ?? 0, DESK, 1.5);
      phone.ring(o.phone?.ring ?? 0, t);
      hanging.draw(o.lamp?.x ?? 0, o.lamp?.y ?? 0, o.lamp?.swing ?? 0, o.lamp?.k ?? 0);
      lights.forEach((c, i) => {
        c.group.visible = o.candles !== undefined;
        c.group.position.set(i ? 5.2 : (o.candles ?? 0), 0, 1.1);
        c.draw(t + i * 4);
      });
    },
  };
}
