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
  plane: { soap: (stuff) => cabin(stuff, 'soap', 'plane'), detective: (stuff) => cabin(stuff, 'detective', 'plane') },
  train: { soap: (stuff) => cabin(stuff, 'soap', 'train'), detective: (stuff) => cabin(stuff, 'detective', 'train') },
  sky: { soap: (stuff) => hill(stuff, 'soap'), detective: (stuff) => hill(stuff, 'detective') },
};
/** A film that was kept for long may name a place that has been pulled down since. */
export const roomOf = (place: Place | undefined, kind: FilmKind): ((stuff: SetStuff) => StageSet) => (ROOMS[place ?? 'room'] ?? ROOMS.room)[kind];
