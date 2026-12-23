import * as THREE from 'three';
import { painted, paintedLater, rimmed, textureOf } from '../canvas';
import { type Surface, paperMaterial } from '../paper-material';
import { drawSvg } from '../paper';
import { hash } from '../math';

export type Sheet = THREE.Mesh<THREE.PlaneGeometry, THREE.MeshLambertMaterial & { surface: Surface }>;

/**
 * A part of a set, cut from paper. `inside` are SVG shapes on a sheet of w by h; the picture is `wide` world units wide and
 * its origin is the middle.
 */
export function sheet(inside: string, w: number, h: number, wide: number, o: { rim?: number; pixels?: number; fold?: number } = {}): Sheet {
  const pixels = Math.min(1400, o.pixels ?? Math.max(160, Math.round((wide * h * 110) / w)));
  const picture = paintedLater((w * pixels) / h, pixels, (g) => {
    const plain = drawSvg(`<svg viewBox="0 0 ${w} ${h}">${inside}</svg>`, pixels);
    g.drawImage(o.rim === 0 ? plain : rimmed(plain.width, plain.height, (r) => r.drawImage(plain, 0, 0), o.rim ?? 5, '#fffaf0'), 0, 0);
  });
  return sheetOfPicture(picture, wide, o.fold);
}
export function sheetOfPicture(picture: HTMLCanvasElement, wide: number, fold = 1): Sheet {
  const geometry = new THREE.PlaneGeometry(wide, (wide * picture.height) / picture.width, fold, fold);
  const mesh = new THREE.Mesh(geometry, paperMaterial(textureOf(picture)));
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** A strip of coloured cardboard that is laid along two curves, new in every picture: walls that bulge, layers that sag. */
export class Strip {
  readonly group = new THREE.Group();
  readonly material: THREE.MeshLambertMaterial & { surface: Surface };
  private readonly front: Float32Array;
  private readonly edge: Float32Array;
  private readonly meshes: [THREE.Mesh, THREE.Mesh];

  /** @param n pieces along the strip. `rim` is the width of the white cut edge. */
  constructor(private readonly n: number, picture: HTMLCanvasElement, private readonly o: { rim?: number; thick?: number; shadow?: boolean } = {}) {
    const make = (z: number, material: THREE.Material) => {
      const geometry = new THREE.BufferGeometry(), count = (n + 1) * 2;
      const at = new Float32Array(count * 3), normal = new Float32Array(count * 3), uv = new Float32Array(count * 2), index: number[] = [];
      for (let i = 0; i <= n; i++) {
        for (const j of [0, 1]) {
          const v = i * 2 + j;
          at[v * 3 + 2] = z;
          normal[v * 3 + 2] = 1;
          uv[v * 2] = i / n;
          uv[v * 2 + 1] = 1 - j;
        }
        if (i < n) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
      }
      geometry.setAttribute('position', new THREE.BufferAttribute(at, 3).setUsage(THREE.DynamicDrawUsage));
      geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
      geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geometry.setIndex(index);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      mesh.castShadow = o.shadow !== false;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      return [mesh, at] as const;
    };
    this.material = paperMaterial(textureOf(picture));
    const [rim, edge] = make(-(o.thick ?? 0.03), new THREE.MeshLambertMaterial({ color: 0xfff6e8, side: THREE.DoubleSide }));
    const [face, front] = make(0, this.material);
    rim.castShadow = false;
    this.meshes = [face, rim];
    [this.front, this.edge] = [front, edge];
    rim.visible = o.rim !== 0;
  }
  /** Lays the strip: `where` writes x, y of the first edge and x, y of the second one for a place 0 to 1. */
  lay(where: (k: number, out: [number, number, number, number]) => void): void {
    const { front, edge, n } = this, rim = this.o.rim ?? 0.045;
    for (let i = 0; i <= n; i++) {
      where(i / n, spot);
      const ax = spot[0], ay = spot[1], bx = spot[2], by = spot[3], long = Math.sqrt((ax - bx) ** 2 + (ay - by) ** 2), k = long > 1e-4 ? rim / long : 0;
      const v = i * 6;
      front[v] = ax;
      front[v + 1] = ay;
      front[v + 3] = bx;
      front[v + 4] = by;
      edge[v] = ax + (ax - bx) * k;
      edge[v + 1] = ay + (ay - by) * k;
      edge[v + 3] = bx + (bx - ax) * k;
      edge[v + 4] = by + (by - ay) * k;
    }
    for (const m of this.meshes) m.geometry.attributes.position!.needsUpdate = true;
  }
  /** Shows only the first part, 0 to 1, as if it was being drawn. */
  reveal(k: number, from = 0): void {
    const a = Math.round(this.n * from), b = Math.round(this.n * k);
    for (const m of this.meshes) m.geometry.setDrawRange(a * 6, Math.max(0, b - a) * 6);
  }
}
const spot: [number, number, number, number] = [0, 0, 0, 0];

/** Plain cardboard with a soft light from one edge to the other and a few specks. */
export const cardboard = (top: string, bottom: string, dots?: { colour: string; n: number; size: number; seed?: number }, w = 512, h = 128): HTMLCanvasElement =>
  painted(w, h, (g) => {
    const s = g.createLinearGradient(0, 0, 0, h);
    s.addColorStop(0, top);
    s.addColorStop(1, bottom);
    g.fillStyle = s;
    g.fillRect(0, 0, w, h);
    if (dots) {
      g.fillStyle = dots.colour;
      for (let i = 0; i < dots.n; i++) {
        const seed = (dots.seed ?? 0) + i, r = dots.size * (0.6 + 0.8 * hash(seed + 0.4));
        g.beginPath();
        g.ellipse(((i + 0.2 + 0.6 * hash(seed)) / dots.n) * w, (0.2 + 0.6 * hash(seed + 0.7)) * h, r, r * 0.8, 0, 0, 7);
        g.fill();
      }
    }
    for (let i = 0; i < 900; i++) {
      g.fillStyle = i % 2 ? 'rgba(255,255,255,.10)' : 'rgba(50,10,40,.07)';
      g.fillRect(hash(i) * w, hash(i + 0.3) * h, 1 + hash(i + 0.7) * 3, 1.5);
    }
  });

/** Light without paper: a round glow that lies over things. */
export function glow(colour: string, size: number): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
  const picture = painted(128, 128, (g) => {
    const s = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    s.addColorStop(0, 'rgba(255,255,255,1)');
    s.addColorStop(0.3, 'rgba(255,255,255,.55)');
    s.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = s;
    g.fillRect(0, 0, 128, 128);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: textureOf(picture), color: colour, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.renderOrder = 6;
  return m;
}

export const place = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, turn = 0): T => {
  o.position.set(x, y, z);
  o.rotation.z = turn;
  return o;
};
