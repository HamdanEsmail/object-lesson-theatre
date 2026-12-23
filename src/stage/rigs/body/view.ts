import type * as THREE from 'three';
import type { Sheet } from '../cut';
import type { Organ } from '../../../../shared/rigs';
import type { Spot } from '../cord';
import type { View } from '../eye';
import type { OrganPart } from './organs';

/** One way to look into the body. */
export interface BodyView {
  readonly group: THREE.Group;
  /** The closed outside; it opens like the door of a doll's house. */
  readonly cover: Sheet;
  readonly parts: Partial<Record<Organ, OrganPart>>;
  /** Organs in the order in which they have to be drawn, because one rests on the other. */
  readonly order: readonly Organ[];
  readonly whole: View;
  /** The cardboard behind it. */
  readonly board: View;
  /** Where the name of an organ hangs. */
  readonly tags: Partial<Record<Organ, Spot>>;
  /** Places for organs that this view does not show; they come in round windows. */
  readonly aside: readonly Spot[];
  /** A way from one organ to another that is better than the straight one. */
  route(from: Organ, to: Organ): readonly Spot[] | null;
}
