import type { RigId } from '../../../shared/rigs';
import type { MakeRig } from '../api';
import { balance } from './balance';
import { body } from './body';
import { cards } from './cards';
import { count } from './count';
import { crowd } from './crowd';
import { fall } from './fall';
import { flow } from './flow';
import { layers } from './layers';
import { lock } from './lock';
import { orbit } from './orbit';
import { signal } from './signal';
import { threads } from './threads';
import { twist } from './twist';
import { wave } from './wave';

/** A wait gives the words more time. For a model nothing happens in it, so no model hears of it. */
export const patient = (make: MakeRig): MakeRig => (ctx) => make({ ...ctx, moves: ctx.moves.filter((m) => m.verb !== 'wait') });
const makers: Record<RigId, MakeRig> = { balance, body, cards, count, crowd, fall, flow, layers, lock, orbit, signal, threads, twist, wave };

/** The paper models of the scene `inside`. */
export const RIG_MAKERS = Object.fromEntries(Object.entries(makers).map(([id, make]) => [id, patient(make)])) as Record<RigId, MakeRig>;
