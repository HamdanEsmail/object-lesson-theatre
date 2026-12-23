import type { RigId } from '../../../shared/rigs';
import type { MakeRig } from '../api';
import { body } from './body';
import { cards } from './cards';
import { crowd } from './crowd';
import { flow } from './flow';
import { layers } from './layers';
import { lock } from './lock';
import { signal } from './signal';
import { wave } from './wave';

/** The eleven paper models of the scene `inside`. */
export const RIG_MAKERS: Partial<Record<RigId, MakeRig>> = { body, cards, crowd, flow, layers, lock, signal, wave };
