import type { RigId } from '../../../shared/rigs';
import type { MakeRig } from '../api';
import { body } from './body';

/** The eleven paper models of the scene `inside`. */
export const RIG_MAKERS: Partial<Record<RigId, MakeRig>> = { body };
