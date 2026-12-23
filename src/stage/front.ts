import * as THREE from 'three';
import type { FilmKind } from '@shared/words';
import { gold, halo, painted, shade, textureOf } from './canvas';
import { SHOW } from './fonts';
import { HudCard, NEAR } from './hud';
import { TAU, clamp, mix } from './math';
import type { World } from './world';

/** Wooden slats that turn until no gap is left. Drawn by the graphics card, so that the edges stay sharp on every screen. */
const SLATS = /* glsl */ `
  uniform float uShut, uCount;
  varying vec2 vAt;
  void main() {
    float row = vAt.y * uCount, y = fract(row) - 0.5, reach = 0.5 * uShut;
    float inside = smoothstep(reach + 0.012, reach - 0.012, abs(y));
    float cord = max(smoothstep(0.004, 0.0025, abs(vAt.x - 0.22)), smoothstep(0.004, 0.0025, abs(vAt.x - 0.78)));
    float bulge = clamp(1.0 - pow(abs(y) / max(reach, 0.001), 2.0), 0.0, 1.0);
    vec3 wood = mix(vec3(0.09, 0.05, 0.10), vec3(0.62, 0.34, 0.16), 0.25 + 0.75 * bulge);
    wood += vec3(0.25, 0.16, 0.05) * smoothstep(0.10, 0.0, abs(y - reach * 0.55)) * uShut;
    wood *= 0.82 + 0.18 * sin(vAt.x * 40.0 + floor(row) * 3.7) * 0.4;
    gl_FragColor = vec4(mix(wood, vec3(0.95, 0.80, 0.52), cord * 0.8), max(inside, cord * step(0.02, uShut)));
    #include <colorspace_fragment>
  }`;

/** The front of the theatre: an arch with bulbs, and a red curtain, or the blinds of an office. Painted for the shape of the screen. */
export class Front {
  private arch: HudCard | null = null;
  private aspect = 0;
  private readonly curtains: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[];
  private readonly blinds: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly valance: HudCard;
  private want = { t: 0, shut: 0, arch: 0 };
  constructor(private readonly world: World, private readonly kind: FilmKind = 'soap') {
    world.afterAim.add(this.place);
    const map = textureOf(velvet());
    this.curtains = [-1, 1].map(() => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 1), new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false }));
      m.renderOrder = 600;
      m.frustumCulled = false;
      m.visible = false;
      world.camera.add(m);
      return m;
    });
    this.valance = new HudCard(world, valancePicture(), 605);
    this.blinds = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: { uShut: { value: 0 }, uCount: { value: 11 } }, transparent: true, depthTest: false, depthWrite: false, fragmentShader: SLATS,
      vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    }));
    this.blinds.renderOrder = 600;
    this.blinds.frustumCulled = false;
    this.blinds.visible = false;
    world.camera.add(this.blinds);
    this.archway();
  }

  /** `shut`: 0 open, 1 closed. `arch`: 0 away, 1 in place. */
  draw(t: number, shut: number, arch: number): void {
    this.want = { t, shut, arch };
    if (arch > 0.001) this.archway().set({ x: 0.5, y: 0.5, w: 1, tall: 2, k: mix(1.5, 1, arch) });
    if (this.kind === 'detective') {
      const { uShut, uCount } = this.blinds.material.uniforms;
      this.blinds.visible = shut > 0.001;
      uShut!.value = Math.min(1.06, 0.04 + 1.02 * shut);
      uCount!.value = this.world.aspect < 1 ? 16 : 11;
      return;
    }
    for (const m of this.curtains) m.visible = shut > 0.001 || arch > 0.02;
    this.valance.set({ x: 0.5, y: 0.045 - (1 - Math.max(arch, shut)) * 0.3, w: 1.04, tall: 2, alpha: shut > 0.001 || arch > 0.02 ? 1 : 0 });
  }
  private archway(): HudCard {
    const { world } = this;
    if (this.arch && Math.abs(this.aspect - world.aspect) < 0.01) return this.arch;
    this.arch?.dispose();
    this.aspect = world.aspect;
    this.arch = new HudCard(world, archPicture(world.aspect, this.kind), 610);
    this.arch.mesh.userData.stays = true; // although a scene may be the first to need it
    return this.arch;
  }
  private readonly place = (): void => {
    const { world, want: { t, shut, arch } } = this;
    const h = 2 * Math.tan((world.camera.fov / 720) * TAU) * NEAR, w = h * world.aspect;
    this.curtains.forEach((m, i) => {
      const s = i ? 1 : -1;
      if (!m.visible) return;
      const open = arch * Math.min(0.13, 0.09 * Math.max(1, 1.5 / world.aspect));
      const wide = mix(open, 0.53, clamp(shut)) * w * (1 + 0.012 * Math.sin(t * 1.1 + i));
      const outside = (w / 2) * (1 + (1 - Math.max(arch, shut)) * 0.3);
      m.scale.set(wide * s, h * 1.06, 1);
      m.position.set(s * (outside - wide / 2), 0, -NEAR);
      m.rotation.z = 0.006 * Math.sin(t * 0.8 + i * 2) * s;
    });
  };
  hide(): void {
    this.arch?.hide();
    this.valance.hide();
    this.blinds.visible = false;
    for (const c of this.curtains) c.visible = false;
  }
  dispose(): void {
    this.world.afterAim.delete(this.place);
    this.arch?.dispose();
    this.valance.dispose();
    for (const c of this.curtains) c.removeFromParent();
  }
}

const velvet = () => painted(1024, 512, (g) => {
  g.fillStyle = shade(g, [0, 0, 0, 512], [[0, '#7a0a26'], [0.6, '#b8183a'], [1, '#8c102e']]);
  g.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 9; i++) {
    const x = i * 114;
    g.fillStyle = shade(g, [x, 0, x + 114, 0], [[0, 'rgba(30,0,14,.62)'], [0.3, 'rgba(255,120,120,.16)'], [0.5, 'rgba(255,170,150,.28)'], [0.75, 'rgba(60,0,20,.10)'], [1, 'rgba(30,0,14,.62)']]);
    g.fillRect(x, 0, 114, 512);
  }
  g.fillStyle = gold(g, 0, 470, 0, 512);
  g.fillRect(0, 474, 1024, 14);
});
const valancePicture = () => painted(1600, 190, (g) => {
  for (let i = 0; i < 10; i++) {
    const x = 80 + i * 160;
    g.fillStyle = halo(g, x, 0, 10, 180, [[0, '#d02a4c'], [0.6, '#a01434'], [1, '#6a0a24']]);
    g.beginPath();
    g.ellipse(x, 0, 86, 160, 0, 0, Math.PI);
    g.fill();
    g.strokeStyle = '#e9b53a';
    g.lineWidth = 9;
    g.stroke();
  }
});

function archPicture(aspect: number, kind: FilmKind): HTMLCanvasElement {
  const [cloth, plinth, sign] = kind === 'soap' ? ['#5f0d2a', '#3c0719', '#4d0a24'] : ['#14283f', '#0a1626', '#10213a'];
  const H = 1000, W = Math.round(H * aspect);
  const side = Math.min(70, W * 0.055), top = 104, foot = 58, r = Math.min(130, W * 0.14);
  return painted(W, H, (g) => {
    const opening = (grow: number) => {
      const x = side - grow, y = top - grow, w = W - 2 * x, h = H - top - foot + 2 * grow;
      g.roundRect(x, y, w, h, [r + grow, r + grow, 0, 0]);
    };
    g.beginPath();
    g.rect(0, 0, W, H);
    opening(0);
    g.save();
    g.clip('evenodd');
    g.fillStyle = cloth!;
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,190,90,.14)';
    for (let i = 0; i * 34 < W; i++) {
      for (let j = 0; j < 30; j++) {
        g.save();
        g.translate(i * 34 + (j % 2) * 17, j * 34);
        g.rotate(Math.PI / 4);
        g.fillRect(-6, -6, 12, 12);
        g.restore();
      }
    }
    g.restore();
    for (const [grow, width, colour] of [[0, 14, '#fffdf6'], [8, 9, ''], [24, 4, '']] as const) {
      g.strokeStyle = colour || gold(g, 0, 0, W, H);
      g.lineWidth = width;
      g.beginPath();
      opening(grow);
      g.stroke();
    }
    g.fillStyle = plinth!;
    g.fillRect(0, H - foot, W, foot);
    g.fillStyle = gold(g, 0, H - foot, W, H);
    g.fillRect(0, H - foot, W, 7);
    for (let i = 0, n = Math.round(W / 74); i < n; i++) {
      const x = ((i + 0.5) / n) * W, y = H - foot * 0.45;
      g.fillStyle = halo(g, x, y, 1, 30, [[0, '#fffdf0'], [0.3, '#ffe9a0'], [0.42, 'rgba(255,190,70,.5)'], [1, 'rgba(255,150,40,0)']]);
      g.fillRect(x - 32, y - 32, 64, 64);
    }
    const plate = Math.min(250, W * 0.36);
    for (const [grow, colour] of [[14, '#fffdf6'], [8, ''], [-3, sign!]] as const) {
      g.fillStyle = colour || gold(g, W / 2 - plate, 0, W / 2 + plate, 90);
      g.beginPath();
      g.ellipse(W / 2, 52, plate + grow, 38 + grow * 0.8, 0, 0, TAU);
      g.fill();
    }
    g.fillStyle = '#ffe7a6';
    g.font = `${Math.round(plate * 0.17)}px ${SHOW}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('Object Lesson', W / 2, 54);
  });
}
