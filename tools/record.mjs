// Keeps a finished show for good, so that the page "Now showing" can play it without the house, the writer and the workshop.
//   node tools/record.mjs <folder of a show that "Real show" brought back> <name in the address>
// Nothing about the film is changed: its script, its voices, its answer sheet and the photo go to public/shows/<name>/.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';

const [from, name] = process.argv.slice(2);
if (!from || !/^[a-z0-9-]+$/.test(name ?? '')) throw new Error('node tools/record.mjs <folder> <name>');
await build({ stdin: { contents: "export * from './shared/pins'; export { programmeOf } from './shared/programme';", resolveDir: '.', loader: 'ts' }, bundle: true, format: 'esm', outfile: '/tmp/record.mjs', logLevel: 'error' });
const { pinsIn, programmeOf } = await import('/tmp/record.mjs');

const { view, scenes } = JSON.parse(readFileSync(`${from}/show.json`, 'utf8')), { sheet } = JSON.parse(readFileSync(`${from}/dossier.json`, 'utf8')).show;
if (view.status !== 'done') throw new Error(`this show is ${view.status}`);
const to = `public/shows/${name}`, at = (file) => `/shows/${name}/${file}`;
rmSync(to, { recursive: true, force: true });
mkdirSync(`${to}/clips`, { recursive: true });
for (const file of ['photo.jpg', 'empty.jpg']) if (existsSync(`${from}/${file}`)) cpSync(`${from}/${file}`, `${to}/${file}`);
const { photo } = view, ours = photo.id.startsWith('table:');
const kept = {
  view: {
    ...view, code: name, yours: false, keep: true, mark: 'before', grumbles: [], steps: [], cost: null, programme: programmeOf(sheet),
    photo: { ...photo, steps: [], ...(!ours && { id: `shows:${name}`, photoUrl: at('photo.jpg'), emptyUrl: existsSync(`${from}/empty.jpg`) ? at('empty.jpg') : null }) },
  },
  scenes: scenes.map((scene) => {
    for (const { url } of scene.clips) cpSync(`${from}/${url}`, `${to}/${url}`);
    return { ...scene, pins: pinsIn(scene, sheet), clips: scene.clips.map((c) => ({ ...c, url: at(c.url) })) };
  }),
};
writeFileSync(`${to}/show.json`, JSON.stringify(kept));
console.log(`${name}: "${view.header.title}", ${view.question} Made in ${view.cost?.seconds} s for ${view.cost?.cents} cents.`);
