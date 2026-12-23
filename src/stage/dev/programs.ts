import * as THREE from 'three';
import { bathScript } from '../../../shared/examples/bath';
import { onionScript } from '../../../shared/examples/onion';
import { readScript } from '../../../shared/script';
import { canvas } from '../canvas';
import { atOnce } from '../chores';
import { produce } from '../film';
import { loadFonts } from '../fonts';
import { rehearsing, stage } from '../reel';
import { World } from '../world';
import { loadTable } from './sheets';
import { STORIES } from './stories';

/** Which paper models need a shader that the film has not sent to the graphics card before the curtain opens. */
export async function programSheet(): Promise<HTMLCanvasElement> {
  await loadFonts();
  let late = 0;
  for (const [name, story] of Object.entries(STORIES)) {
    const soap = story.kind === 'soap', text = (soap ? onionScript : bathScript).replace(/SCENE: inside[\s\S]*?\n\n/, `${story.scene.trim()}\n\n`).replace(/\nSCENE: wake/, `${(story.papers ?? '').trim()}\n\nSCENE: wake`);
    const { header, scenes } = readScript(text).script, scene = scenes.find((s) => s.piece === 'inside')!;
    const world = new World(canvas(8, 8), { shadows: 64 });
    world.resize(32, 18, 1);
    const film = produce(world, await loadTable(), { kind: soap ? 'soap' : 'detective', header, seed: 3, gentle: false, calm: false });
    atOnce(film.sending());
    const programs = () => world.renderer.info.programs?.length ?? 0;
    const before = programs(), reel = stage(film, { ...scene, clips: [], drawn: [], pins: [] }), added: string[] = [];
    for (const top of reel.props) top.traverse((o) => {
      const mesh = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
      if (!mesh.material) return;
      const was = programs(), m = mesh.material as THREE.MeshLambertMaterial;
      world.renderer.compile(mesh, world.camera, world.scene);
      if (programs() > was) added.push(`${m.type}${m.map ? ' map' : ''}${m.transparent ? ' transparent' : ''}${m.alphaTest ? ' cut' : ''}${m.side === THREE.DoubleSide ? ' double' : ''}${m.vertexColors ? ' vertex colours' : ''}${o instanceof THREE.InstancedMesh ? ` instanced${o.instanceColor ? ' coloured' : ''}` : ''}${mesh.receiveShadow ? ' shaded' : ''} [${m.customProgramCacheKey().slice(0, 20).replace(/\s+/g, ' ')}]`);
    });
    const known = programs();
    atOnce(rehearsing(film, reel, () => true));
    late += programs() - before;
    if (programs() > known) added.push(...world.renderer.info.programs!.slice(known).map((p) => `drawn: ${p.name} ${p.cacheKey.slice(-160)}`));
    console.log(`${name.padEnd(12)} ${before} + ${known - before} + ${programs() - known} when drawn: ${added.join(' | ')}`);
    film.dispose();
    world.dispose();
  }
  console.log(`${late} shaders come late`);
  return canvas(8, 8);
}
