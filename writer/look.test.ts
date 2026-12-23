import { describe, expect, it } from 'vitest';
import { WriterError, requestOf } from './ask';
import { lookAsk } from './look';

const photo = { jpeg: 'AAAA', width: 1600, height: 1200 };
const thing = (name: string, box: number[], more = {}) => ({ name, look: 'a thing', material: 'ceramic', box, up: 0, cm: 12, whole: true, ...more });
const read = (verdict: string, things: unknown[]) => lookAsk(photo).read(JSON.stringify({ verdict, place: 'a table', things }));

describe('the look at a photo', () => {
  it('turns pixels into fractions and puts whole things first', () => {
    const seen = read('good', [
      thing('Half Plate', [0, 0, 400, 300], { whole: false }),
      thing('Teapot', [800, 300, 1200, 900], { up: -90 }),
      thing('Fork', [1700, 100, 1300, 700]),
    ]);
    expect(seen.problem).toBeNull();
    expect(seen.things.map((t) => [t.id, t.name])).toEqual([['t1', 'teapot'], ['t2', 'fork'], ['t3', 'half plate']]);
    expect(seen.things[0]).toMatchObject({ box: { x: 0.5, y: 0.25, w: 0.25, h: 0.5 }, up: 270 });
    expect(seen.things[1]!.box.x + seen.things[1]!.box.w).toBe(1);
  });

  it('leaves out dots and the whole table, and never takes more than twelve', () => {
    const many = Array.from({ length: 15 }, (_, i) => thing(`cup ${i}`, [i * 100, 0, i * 100 + 90, 200]));
    expect(read('good', [thing('crumb', [5, 5, 15, 15]), thing('table', [0, 0, 1600, 1200]), ...many]).things).toHaveLength(12);
  });

  it('says what is wrong with a photo', () => {
    const two = [thing('cup', [0, 0, 300, 300]), thing('pen', [400, 0, 700, 300])];
    expect(read('good', two).problem).toBe('too-few-things');
    expect(read('no-things', []).problem).toBe('too-few-things');
    expect(read('only-people', []).problem).toBe('only-people');
    expect(read('only-people', [...two, thing('jar', [800, 0, 900, 300])]).problem).toBeNull();
    expect(read('not-a-photo', []).problem).toBe('not-a-photo');
  });

  it('throws when the answer is no JSON', () => {
    expect(() => lookAsk(photo).read('Sorry, I cannot')).toThrow(WriterError);
  });

  it('becomes a request with a schema and without a thinking field', () => {
    const body = requestOf(lookAsk(photo));
    expect(body.system[0]).not.toHaveProperty('cache_control');
    expect(requestOf({ ...lookAsk(photo), often: true }).system[0]).toMatchObject({ cache_control: { type: 'ephemeral' } });
    expect(body.output_config).toMatchObject({ effort: 'low', format: { type: 'json_schema' } });
    expect(body).not.toHaveProperty('thinking');
    expect(body.messages[0]!.content[0]).toMatchObject({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg' } });
    expect(JSON.stringify(body.output_config)).not.toMatch(/nullable|minimum|minItems/);
  });
});
