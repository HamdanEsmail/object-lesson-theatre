import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { cacheControlFor } from '../node_modules/@convex-dev/static-hosting/dist/component/serving.js';
import { PROGRAM_NAMES, markOf, mediaNames } from '../tools/media';
import { media, withMedia } from './media';

const mark = markOf('public');

test('under its second name the network may keep a file, under its first one it may not', () => {
  for (const path of ['/trailer/wide.mp4', '/sound/noises.mp3', '/shows/easy-come-easy-go/photo.jpg', '/shows/the-fall-guy/clips/0-0.mp3', '/tables/breakfast/empty.jpg', '/pictures/table-tall.webp']) {
    expect(cacheControlFor(path), path).toContain('max-age=0');
    expect(cacheControlFor(media(path, mark)), path).toContain('immutable');
  }
});

test('a program file may be kept, also when its hash has only letters', () => {
  for (const name of Object.values(PROGRAM_NAMES)) {
    const file = `/${name.replace('[name]', 'stage').replace('[extname]', '.css')}`;
    expect(cacheControlFor(file.replace('[hash]1', 'BLPjnRBF'))).toContain('max-age=0'); // so it was before
    expect(cacheControlFor(file.replace('[hash]', 'BLPjnRBF'))).toContain('immutable');
  }
});

test('only our own files get one', () => {
  for (const path of ['https://somewhere.convex.cloud/api/storage/1.jpg', '/shows/the-fall-guy/show.json', 'blob:1/sound/a.mp3', '/icon.svg', 'See /sound/noises.mp3', '/pictures/']) expect(media(path, mark)).toBe(path);
});

test('without a build everything has its first name', () => expect(media('/sound/noises.mp3')).toBe('/sound/noises.mp3'));

test('a kept film asks for its photo and all its voices under the second name', () => {
  const { view, scenes } = withMedia<{ view: { photo: { photoUrl: string } }; scenes: { clips: { url: string }[] }[] }>(readFileSync('public/shows/easy-come-easy-go/show.json', 'utf8'), mark);
  const urls = [view.photo.photoUrl, ...scenes.flatMap((s) => s.clips.map((c) => c.url))];
  expect(urls).toHaveLength(33);
  for (const url of urls) expect(url).toContain(`-${mark}.`);
});

test('the picture that is loaded before the app has the name that the app asks for', () => {
  const html = (mediaNames(mark).transformIndexHtml as (html: string) => string)(readFileSync('index.html', 'utf8'));
  expect(html).toContain(`'tall' : 'wide'}-${mark}.webp\``);
});
