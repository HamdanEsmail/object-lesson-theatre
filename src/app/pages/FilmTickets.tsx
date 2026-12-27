import type { FilmKind } from '@shared/types';
import { FILMS } from '@shared/words';
import { media } from '../../media';
import { Tick } from './icons';

const ORDER: FilmKind[] = ['detective', 'soap'];

/** Two film tickets; the chosen one is yellow. */
export function FilmTickets({ kind, set }: { kind: FilmKind; set(kind: FilmKind): void }) {
  return (
    <fieldset className="tickets">
      <legend><h2>What kind of film?</h2></legend>
      {ORDER.map((k) => (
        <label key={k} className={`ticket ${k === kind ? 'on' : ''}`}>
          <input className="unseen" type="radio" name="kind" checked={k === kind} onChange={() => set(k)} />
          <img src={media(`/pictures/film-${k}.webp`)} alt="" />
          <span><b>{FILMS[k].ticket}</b>{FILMS[k].tease}</span>
          <i>{k === kind && <Tick />}</i>
        </label>
      ))}
    </fieldset>
  );
}
