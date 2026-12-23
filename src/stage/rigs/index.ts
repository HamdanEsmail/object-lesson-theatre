import type { RigId } from '../../../shared/rigs';
import type { MakeRig } from '../api';
import { balance } from './balance';
import { body } from './body';
import { cards } from './cards';
import { count } from './count';
import { crowd } from './crowd';
import { flow } from './flow';
import { layers } from './layers';
import { lock } from './lock';
import { orbit } from './orbit';
import { signal } from './signal';
import { wave } from './wave';

/** The eleven paper models of the scene `inside`. */
export const RIG_MAKERS: Partial<Record<RigId, MakeRig>> = { balance, body, cards, count, crowd, flow, layers, lock, orbit, signal, wave };
