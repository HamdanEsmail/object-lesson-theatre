import * as THREE from 'three';
import type { Cam } from './api';
import type { Steps } from './chores';
import { LIGHTS, copyLight } from './light';
import { limelight } from './paper-material';

/**
 * A little more contrast and colour, the way a printed poster looks. Done while painting, without a second pass. The number
 * that three.js calls exposure says here how much colour is left: it reaches every material without a change of its own.
 */
const GRADE = 'vec3 CustomToneMapping( vec3 color ) { return color; }';
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(GRADE, /* glsl */ `
vec3 CustomToneMapping( vec3 color ) {
  vec3 c = clamp( color, 0.0, 1.0 );
  c = mix( vec3( dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) ), c, 1.13 * toneMappingExposure );
  return clamp( mix( c, c * c * ( 3.0 - 2.0 * c ), 0.20 ), 0.0, 1.0 );
}`);

/** What lies over the whole picture: dark edges, a flash, a fade, two bars. */
export interface Lens {
  vignette: number;
  flash: number;
  /** 0 clear, 1 black. */
  fade: number;
  /** A round opening that closes, 0 open, 1 shut. */
  iris: number;
  /** Where the iris closes: -1 to 1, y up. */
  eye: [x: number, y: number];
}

/** Renderer, camera and lights. There is one world; sets, actors and rigs are hung into `scene`. */
export class World {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 120);
  readonly light = copyLight(LIGHTS.warm);
  readonly lens: Lens = { vignette: 0.3, flash: 0, fade: 0, iris: 0, eye: [0, 0] };
  /** Light through blinds on the actors, 0 to 1. */
  bars = 0;
  /** width / height of the picture. */
  aspect = 16 / 9;
  private readonly ambient = new THREE.AmbientLight();
  private readonly key = new THREE.DirectionalLight();
  private readonly points = [new THREE.PointLight(0xffffff, 0, 0, 0), new THREE.PointLight(0xffffff, 0, 0, 0)] as const;
  private readonly sent = new WeakSet<THREE.Texture>();
  private readonly forget = (e: { target: THREE.Texture }): void => void this.sent.delete(e.target);
  /** Of the picture, in the pixels of a page. */
  size = { w: 1, h: 1 };
  /** What hangs in front of the lens finds its place when the camera has found its own. */
  readonly afterAim = new Set<() => void>();
  readonly spot = new THREE.SpotLight(0xfff0cf, 0, 0, 0.26, 0.55, 0);
  private readonly glass: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

  constructor(readonly canvas: HTMLCanvasElement, o: { shadows?: number; keep?: boolean } = {}) {
    // Our own context, because three.js always asks for a transparent one, and then the page shines through soft paper edges.
    const wish = { alpha: false, antialias: true, preserveDrawingBuffer: o.keep ?? false, powerPreference: 'high-performance' as const };
    const context = canvas.getContext('webgl2', wish) as WebGL2RenderingContext | null;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, ...wish, ...(context ? { context } : {}) }));
    // Asking for the errors of a shader makes the browser wait until it is ready. The contact sheets ask, the show does not.
    r.debug.checkShaderErrors = o.keep ?? false;
    this.scene.matrixWorldAutoUpdate = false; // see shoot
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.CustomToneMapping;
    r.setClearColor(0x14050f, 1);
    const { key, spot } = this;
    key.castShadow = true;
    key.shadow.mapSize.setScalar(o.shadows ?? 2048);
    key.shadow.bias = -0.0008;
    key.shadow.normalBias = 0.035;
    key.shadow.radius = 4;
    Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -6, near: 0.5, far: 44 });
    this.glass = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), lensMaterial());
    this.glass.frustumCulled = false;
    this.glass.renderOrder = 1000;
    this.scene.add(this.camera, this.ambient, key, key.target, ...this.points, spot, spot.target, this.glass);
  }

  resize(width: number, height: number, ratio: number): void {
    this.aspect = width / Math.max(1, height);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.size = { w: width, h: height };
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
  }

  /** One dark stage, one cone of light. */
  spotlight(strength: number, x = 0, y = 1.4, z = 0): void {
    this.spot.intensity = strength * 3.6;
    this.spot.position.set(x * 0.8, y + 9, z + 6.5);
    this.spot.target.position.set(x, y, z);
  }

  aim(c: Cam): void {
    const { camera } = this;
    camera.position.set(...c.p);
    camera.up.set(0, 1, 0);
    camera.lookAt(...c.l);
    if (c.roll) camera.rotateZ(c.roll);
    if (Math.abs(camera.fov - c.f) > 1e-3) {
      camera.fov = c.f;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    for (const place of this.afterAim) place();
  }

  shoot(): void {
    const { light: l, lens, points } = this;
    lit(this.ambient, l.ambient);
    lit(this.key, l.key);
    lit(points[0], l.left);
    lit(points[1], l.right);
    this.key.position.set(...l.keyAt);
    this.key.target.position.set(0, 1, 0);
    points[0].position.set(...l.leftAt);
    points[1].position.set(...l.rightAt);
    for (const [at, [r, g, b, much]] of [[limelight.uRimLeft, l.rimLeft], [limelight.uRimRight, l.rimRight]] as const) at.value.set(r, g, b).multiplyScalar(much);
    this.renderer.toneMappingExposure = l.colour;
    limelight.uLift.value = l.lift;
    limelight.uBars.value.set(this.bars, this.renderer.domElement.height / 11);
    const u = this.glass.material.uniforms;
    u.uLens!.value.set(lens.vignette, lens.flash, lens.fade, lens.iris);
    u.uAspect!.value.set(this.aspect, ...lens.eye);
    this.glass.visible = lens.vignette + lens.flash + lens.fade + lens.iris > 0.002;
    // Most of what hangs here is hidden, and what is hidden need not know where it is.
    for (const o of this.scene.children) if (o.visible) o.updateMatrixWorld();
    this.renderer.render(this.scene, this.camera);
  }

  /**
   * Draws pictures that nobody sees, a few pixels large, so that everything in them is already on the graphics card when it
   * is needed. The real picture has to follow before the browser shows the canvas.
   */
  unseen(draw: () => void, shadows: boolean): void {
    const { renderer: r, size } = this;
    r.shadowMap.autoUpdate = shadows;
    r.setViewport(0, 0, 8, 8);
    try {
      draw();
    } finally {
      r.setViewport(0, 0, size.w, size.h);
      r.shadowMap.autoUpdate = true;
    }
  }

  /** Sends the pictures and shaders of these things to the graphics card, one after the other. */
  *warming(things: Iterable<THREE.Object3D>): Steps<void> {
    const all = [...things];
    for (const o of all) this.renderer.compile(o, this.camera, this.scene);
    yield;
    for (const map of mapsOf(all)) {
      if (this.sent.has(map)) continue;
      this.sent.add(map);
      map.addEventListener('dispose', this.forget);
      this.renderer.initTexture(map);
      yield;
    }
  }

  /** Draws something once for nobody, so that its shaders are ready, those of its shadow too. Then it is gone again. */
  *trying(thing: THREE.Object3D): Steps<void> {
    this.scene.add(thing);
    yield* this.warming([thing]);
    this.unseen(() => this.shoot(), true);
    this.strike([thing]);
    yield;
  }

  /** Takes things out of the world and frees their memory, except pictures that something else in the world still shows. */
  strike(things: Iterable<THREE.Object3D>): void {
    const gone = [...things];
    for (const o of gone) {
      (o.userData.leave as (() => void) | undefined)?.();
      o.removeFromParent();
    }
    const used = mapsOf([this.scene]);
    for (const map of mapsOf(gone)) if (!used.has(map)) map.dispose();
    // The materials stay with their shaders: the next scene needs the same ones, and they are small.
    for (const o of gone) o.traverse((part) => (part as THREE.Mesh).geometry?.dispose());
  }

  dispose(): void {
    this.renderer.dispose();
  }
}

function mapsOf(things: Iterable<THREE.Object3D>): Set<THREE.Texture> {
  const maps = new Set<THREE.Texture>();
  for (const thing of things) {
    thing.traverse((o) => {
      const { material } = o as THREE.Mesh;
      for (const m of material ? [material].flat() : []) {
        const { map } = m as THREE.MeshBasicMaterial;
        if (map) maps.add(map);
      }
    });
  }
  return maps;
}

const lit = (lamp: THREE.Light, [r, g, b, strength]: [number, number, number, number]) => {
  lamp.color.setRGB(r, g, b, THREE.SRGBColorSpace);
  lamp.intensity = strength;
};

function lensMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: { uLens: { value: new THREE.Vector4() }, uAspect: { value: new THREE.Vector3(1, 0, 0) } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */ `
      varying vec2 vAt; uniform vec4 uLens; uniform vec3 uAspect;
      void main() {
        float far = length(vAt * vec2(0.86, 0.92));
        float dark = uLens.x * smoothstep(0.42, 1.38, far) * 1.25;
        vec2 round = (vAt - uAspect.yz) * vec2(uAspect.x, 1.0) / max(uAspect.x, 1.0);
        dark = max(dark, smoothstep(0.0, 0.012, length(round) - (1.0 - uLens.w) * 1.5) * step(0.001, uLens.w));
        dark = clamp(max(dark, uLens.z), 0.0, 1.0);
        float white = uLens.y * (1.0 - dark);
        float a = clamp(dark + white, 0.0, 1.0);
        gl_FragColor = vec4(mix(vec3(0.03, 0.01, 0.05), vec3(1.0, 0.98, 0.94), white / max(a, 0.001)), a);
      }`,
  });
}

/** Takes something out of the world and gives back the memory of the graphics card. */
export function scrap(thing: THREE.Object3D): void {
  thing.removeFromParent();
  thing.traverse((o) => {
    const { geometry, material } = o as THREE.Mesh;
    geometry?.dispose();
    for (const m of material ? [material].flat() : []) {
      (m as THREE.MeshBasicMaterial).map?.dispose();
      m.dispose();
    }
  });
}
