import type { FilmKind, Place } from '@shared/words';
import { cabin } from './cabin';
import { hill } from './hill';
import { kitchen } from './kitchen';
import type { SetStuff, StageSet } from './kit';
import { office } from './office';
import { villa } from './villa';

/** Every place builds one room for the soap opera and one for the detective case. */
const ROOMS: Record<Place, Record<FilmKind, (stuff: SetStuff) => StageSet>> = {
  room: { soap: villa, detective: office },
  kitchen: { soap: (stuff) => kitchen(stuff, 'soap'), detective: (stuff) => kitchen(stuff, 'detective') },
  cabin: { soap: (stuff) => cabin(stuff, 'soap'), detective: (stuff) => cabin(stuff, 'detective') },
  sky: { soap: (stuff) => hill(stuff, 'soap'), detective: (stuff) => hill(stuff, 'detective') },
};
export const roomOf = (place: Place | undefined, kind: FilmKind): ((stuff: SetStuff) => StageSet) => ROOMS[place ?? 'room'][kind];
