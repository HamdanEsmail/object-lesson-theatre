import type { Scene } from '../../../shared/types';
import { RIGS, type RigId } from '../../../shared/rigs';
import { onionScript } from '../../../shared/examples/onion';
import { isMove, readScript } from '../../../shared/script';
import { canvas, inkOf } from '../canvas';
import { produce } from '../film';
import { loadFonts } from '../fonts';
import { project, stage } from '../reel';
import { World } from '../world';
import { loadTable } from './sheets';

/** Which papers and labels a model gets, and for every verb the moves that lead to it; the last one is looked at. */
interface Trial { papers: string; opts: string; verbs: Record<string, string[]> }
const p = (list: string) => list.split(', ').map((pair) => { const [id, art] = pair.split('='); return `PAPER: ${id} = ${id} | art=${art ?? id}`; }).join('\n');

export const TRIALS: Record<RigId, Trial> = {
  flow: {
    papers: p('blood, oxygen, plug=fat'), opts: 'stuff=blood | tube=blood vessel | gate=valve | carry=oxygen | from=lungs | to=muscle',
    verbs: { run: ['run fast'], narrow: ['narrow nearly'], widen: ['widen half'], block: ['block plug'], clear: ['block plug', 'clear'], open: ['close', 'open'], close: ['close'], leak: ['leak'], load: ['load'], unload: ['load', 'unload'], dissolve: ['load', 'dissolve'], drain: ['drain'], dry: ['dry'] },
  },
  crowd: {
    papers: p('water=molecule, oxygen, brown=rock'), opts: 'a=water | na=12 | b=oxygen | nb=8 | box=a closed bottle | shell=closed',
    verbs: { calm: ['rush', 'calm'], wander: ['calm', 'wander'], rush: ['calm', 'rush'], spread: ['huddle', 'spread'], huddle: ['huddle'], rise: ['rise b'], sink: ['sink b'], escape: ['escape b all'], add: ['add b 6'], fade: ['fade b'], sleep: ['sleep a'], wake: ['sleep a', 'wake a'], mix: ['sort', 'mix'], sort: ['sort'], pair: ['pair'], turn: ['turn a brown'], colour: ['colour a brown'], press: ['press'], burst: ['burst a'] },
  },
  threads: {
    papers: p('fat'), opts: 'strands=wool | between=fat',
    verbs: { tangle: ['link', 'tangle'], pull: ['pull'], stretch: ['stretch'], snap: ['snap'], curl: ['curl'], link: ['link'], unlink: ['link', 'unlink'], gather: ['gather'], part: ['gather', 'part'], slide: ['slide'], swell: ['swell'], shrink: ['shrink'] },
  },
  layers: {
    papers: p('sun'), opts: 'l1=the outermost layer of skin | l2=blood vessels | l3=fat | l4=muscle | through=sun',
    verbs: { point: ['point l2'], pull: ['pull l3'], shrink: ['shrink l2'], swell: ['swell l2'], fold: ['fold l1'], smooth: ['fold l1', 'smooth l1'], slide: ['slide l2 right'], crack: ['crack l1'], heat: ['heat l2'], cool: ['cool l2'], pass: ['pass down l3'], bounce: ['bounce l2'], melt: ['melt l2'] },
  },
  signal: {
    papers: p('eye, brain, muscle'), opts: 's1=eye | s2=brain | s3=muscle | line=the long nerve',
    verbs: { send: ['send s1 s3'], cut: ['cut s2'], mend: ['cut s2', 'mend s2'], light: ['light s2'], dim: ['dim s2'], shake: ['shake s3'], squeeze: ['squeeze s3'], repeat: ['send s1 s3', 'repeat'] },
  },
  wave: {
    papers: p('sun, eye, air=molecule'), opts: 'kind=light | from=sun | to=eye | through=the air | stuff=air',
    verbs: { send: ['send'], split: ['send', 'split'], scatter: ['send', 'scatter blue'], pass: ['send', 'pass'], weaken: ['send', 'pass', 'weaken'], thicken: ['thicken'], bounce: ['send', 'bounce'], bend: ['send', 'bend'], soak: ['send', 'soak'], long: ['send', 'pass', 'long'], short: ['send', 'pass', 'short'], loud: ['send', 'pass', 'loud'], quiet: ['send', 'pass', 'quiet'], arrive: ['send', 'pass', 'arrive'] },
  },
  lock: {
    papers: p('fat, water=drop, soap'), opts: 'a=fat | b=water | c=soap',
    verbs: { meet: ['meet'], fit: ['fit'], miss: ['miss'], pull: ['pull'], push: ['push'], split: ['split a'], become: ['become'], hold: ['hold'], free: ['hold', 'free'], flip: ['flip b'] },
  },
  fall: {
    papers: p('cup=weight, feather'), opts: 'thing=cup | other=feather | from=the table | ground=the floor',
    verbs: { slide: ['slide'], tip: ['slide', 'tip'], fall: ['fall half'], drift: ['drift other'], toss: ['toss full'], bounce: ['bounce'], roll: ['roll left'], float: ['float'], sink: ['sink'], rise: ['rise'], arrow: ['arrow down'], higher: ['higher'], again: ['fall', 'again'] },
  },
  twist: {
    papers: '', opts: 'thing=catside | ground=the floor',
    verbs: { drop: ['drop'], front: ['front'], back: ['front', 'back'], land: ['front', 'back', 'land'], again: ['front', 'again'] },
  },
  balance: {
    papers: p('feather, weight'), opts: 'left=a kilo of feathers | right=a kilo of iron | lp=feather | rp=weight',
    verbs: { add: ['add left 4'], take: ['add left 6', 'take left 4'], tip: ['tip right'], level: ['tip right', 'level'] },
  },
  count: {
    papers: p('coin, bread'), opts: 'r1=Your savings | p1=coin | n1=10 | r2=Loaves you can buy | p2=bread | n2=5',
    verbs: { set: ['set r1 4'], add: ['add r1 5'], take: ['take r1 6'], double: ['double r2'], move: ['move r1 r2 4'], mark: ['mark r2'], date: ['date'] },
  },
  orbit: {
    papers: p('sun, earth, moon'), opts: 'middle=sun | planet=earth | moon=moon',
    verbs: { shine: ['shine'], spin: ['spin'], circle: ['circle planet half'], catchup: ['circle planet nearly', 'wait', 'circle planet nearly', 'wait', 'catchup'], tilt: ['tilt'], line: ['line'], look: ['look moon'], pull: ['pull'] },
  },
  body: {
    papers: p('bread'), opts: 'view=chest',
    verbs: { point: ['point lungs'], go: ['go bread mouth stomach'], signal: ['signal brain diaphragm'], squeeze: ['squeeze stomach'], swell: ['swell lungs'], relax: ['swell lungs', 'relax lungs'], shake: ['shake diaphragm'], fold: ['fold stomach'], open: ['close throat', 'open throat'], close: ['close throat'], warm: ['warm heart'], cool: ['cool heart'] },
  },
  cards: {
    papers: p('boat, clock, coin'), opts: 'c1=boat | t1=Sailors on the sea | c2=clock | t2=Time zones | c3=coin | t3=Money',
    verbs: { flip: ['flip c1'], arrow: ['arrow c1 c2'], tick: ['tick c2'], cross: ['cross c2'] },
  },
};
/** Verbs that need words. */
const WORDS: Record<string, string> = { arrow: ' "its weight"', date: ' "Ten years later"' };

/** Every verb of a model before and after, with the sentence that the writer reads: `audit crowd`, `audit layers point,pull --aspect 0.5`. */
export async function auditSheet(o: Record<string, string | undefined>): Promise<HTMLCanvasElement> {
  const [id = 'wave', only] = (o.words ?? '').split(' ') as [RigId, string?], trial = TRIALS[id], rig = RIGS[id];
  await loadFonts();
  const verbs = Object.keys(rig.verbs).filter((v) => !only || only.split(',').includes(v));
  const scenes = verbs.map((v) => `SCENE: inside | rig=${id} | ${trial.opts}\n* wait\n${trial.verbs[v]!.map((m) => `* ${m}${id === 'fall' || id === 'count' ? WORDS[m.split(' ')[0]!] ?? '' : ''}`).join('\n')}`);
  const text = onionScript.replace(/SCENE: inside[\s\S]*?\n\n/, `${scenes.join('\n\n')}\n\n`).replace(/\nSCENE: wake/, `${trial.papers}\n\nSCENE: wake`);
  const { script, problems } = readScript(text);
  for (const problem of problems) if (problem.level === 'clumsy') console.log(problem.say);
  const inside = script.scenes.filter((s: Scene) => s.piece === 'inside');
  const aspect = Number(o.aspect ?? 1.78), w = Number(o.w ?? (aspect < 1 ? 220 : 400)), h = Math.round(w / aspect), columns = Number(o.columns ?? (aspect < 1 ? 4 : 3)), foot = 46;
  const world = new World(canvas(8, 8), { keep: true, shadows: 1024 });
  world.resize(w, h, 1);
  const film = produce(world, await loadTable(), { kind: 'detective', header: script.header, seed: 3, gentle: false, calm: false });
  const sheet = canvas((2 * w + 12) * columns, (h + foot) * Math.ceil(verbs.length / columns)), g = inkOf(sheet);
  g.fillStyle = '#120409';
  g.fillRect(0, 0, sheet.width, sheet.height);
  g.textAlign = 'left';
  inside.forEach((scene, i) => {
    const reel = stage(film, { ...scene, clips: [], drawn: [], pins: [] }), move = reel.beats.filter((b) => isMove(b.beat)).at(-1)!, x = (i % columns) * (2 * w + 12), y = Math.floor(i / columns) * (h + foot), verb = verbs[i]!;
    [Math.max(0.9, move.a - 0.36), Math.min(move.b + 0.25, reel.length)].forEach((u, j) => {
      project(film, reel, u);
      g.drawImage(world.canvas, x + j * w, y);
    });
    const says: string = (rig.verbs as Record<string, { does: string }>)[verb]!.does;
    g.fillStyle = '#ffc93c';
    g.font = '700 16px system-ui';
    g.fillText(trial.verbs[verb]!.join(', '), x + 4, y + h + 17, 2 * w - 8);
    g.fillStyle = '#ffe7d0';
    g.font = '14px system-ui';
    g.fillText(says, x + 4, y + h + 36, 2 * w - 8);
  });
  return sheet;
}
