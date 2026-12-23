import type { Mood, Voice } from '@shared/words';
import type { Film } from './pieces/api';

/** How somebody poses for the camera when the play has not begun: on the star card and under the title. */
const POSES: Record<Voice, Mood> = {
  velvet: 'proud', noir: 'stern', brass: 'proud', reed: 'scared', honey: 'sly', romeo: 'loving', rust: 'sly', dove: 'loving', silk: 'smug',
  matron: 'grumpy', crisp: 'stern', granny: 'sly', chirp: 'happy', squeak: 'happy', hush: 'smug',
};
export const poseOf = (film: Film, id: string): Mood => {
  const role = film.role(id);
  if (!role) return 'calm';
  if (film.gentle) return 'calm';
  // The gentle voice in pearls is a leading lady, not a girl in love.
  return role.voice === 'dove' && role.wears.includes('pearls') ? 'proud' : POSES[role.voice];
};
