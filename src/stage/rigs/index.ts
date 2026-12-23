import type { RigId } from '../../../shared/rigs';
import type { MakeRig } from '../api';
import { body } from './body';
import { cards } from './cards';
import { crowd } from './crowd';
import { lock } from './lock';
import { signal } from './signal';

/** The eleven paper models of the scene `inside`. */
export const RIG_MAKERS: Partial<Record<RigId, MakeRig>> = { body, cards, crowd, lock, signal };
