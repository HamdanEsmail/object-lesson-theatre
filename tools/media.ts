// The second names of our pictures, sounds and films, which let the network in front of Convex keep them (src/media.ts).
import { createHash } from 'node:crypto';
import { copyFileSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { isMedia, marked } from '../src/media';

const filesOf = (folder: string): string[] =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => join(f.parentPath, f.name).slice(folder.length).replaceAll('\\', '/'))
    .filter(isMedia)
    .sort();

/** One mark for all: it changes as soon as one of the files does. The 1 is there because the server wants to see a digit. */
export function markOf(folder: string): string {
  const all = createHash('sha256');
  for (const path of filesOf(folder)) all.update(path).update(readFileSync(join(folder, path)));
  return `m1${all.digest('hex').slice(0, 8)}`;
}

/** The program files have such names from the start, but one hash in five has only letters, and then the server does not trust it. */
export const PROGRAM_NAMES = { entryFileNames: 'assets/[name]-[hash]1.js', chunkFileNames: 'assets/[name]-[hash]1.js', assetFileNames: 'assets/[name]-[hash]1[extname]' };

/** Puts every file into the finished site a second time. The first name stays, for pages that are open and links that are out. */
export function mediaNames(mark: string): Plugin {
  let out = 'dist';
  return {
    name: 'media-names',
    apply: 'build',
    configResolved: (config) => void (out = join(config.root, config.build.outDir)),
    transformIndexHtml: (html) => html.replace("'wide'}.webp`", `'wide'}-${mark}.webp\``),
    closeBundle() {
      for (const path of filesOf(out)) copyFileSync(join(out, path), join(out, marked(path, mark)));
    },
  };
}
