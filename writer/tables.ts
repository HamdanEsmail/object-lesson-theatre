import { ORGANS, RIGS } from '../shared/rigs';
import {
  ACTS, ARTS, AUTOMATIC, COLOURS, EFFECTS, GESTURES, MOODS, PIECES, PLACES, TIMES, VOICES, WEARS, WEATHERS,
  type FilmKind, type Piece, type PieceId, type Verb,
} from '../shared/words';

/** The vocabulary as Claude reads it. Printed from the code that reads and plays it, so nothing can be missing. */

const glossary = (table: Record<string, string>) => Object.entries(table).map(([word, says]) => `${word}: ${says}`).join('\n');
const verbs = (table: Record<string, Verb>, indent = '') =>
  Object.entries(table).map(([verb, v]) => `${indent}${verb}${v.args ? ` ${v.args}` : ''} = ${v.does}`).join('\n');

export const moods = () => glossary(MOODS);
export const gestures = () => glossary(GESTURES);
export const wears = () => glossary(WEARS);
export const voices = () => glossary(VOICES);
export const acts = () => verbs(ACTS);
export const effects = () => glossary(EFFECTS);
export const colours = () => COLOURS.join(', ');

/** Most pictures explain themselves; the others get their label. */
export const arts = () => Object.entries(ARTS).map(([id, label]) => (label.toLowerCase().includes(id) ? (label.length > id.length + 8 ? `${id} (${label})` : id) : `${id} (${label})`)).join(', ');

export function pieces(kind: FilmKind, only?: readonly PieceId[]): string {
  return (Object.entries(PIECES) as [PieceId, Piece][])
    .filter(([id, p]) => !AUTOMATIC.includes(id) && p[kind] && (!only || only.includes(id)))
    .map(([id, p]) => `${id}${p.opts ? ` | ${p.opts.replace(':', '=')}` : ''}\n  ${p[kind]} ${p.use}`)
    .join('\n');
}

export const rigs = () =>
  Object.entries(RIGS)
    .map(([id, r]) => {
      const parts = Object.entries(r.parts).map(([name, kind]) => `${name}=${kind}`).join(' | ');
      return `${id}: ${r.shows} For ${r.goodFor}.\n  SCENE: inside | rig=${id} | ${parts}\n${verbs(r.verbs, '  ')}`;
    })
    .join('\n');

export const SET_WORDS = `place, one of:\n${glossary(PLACES)}\nweather: ${WEATHERS.join(', ')}. time: ${TIMES.join(', ')}.`;
export const ORGAN_WORDS = ORGANS.join(', ');
