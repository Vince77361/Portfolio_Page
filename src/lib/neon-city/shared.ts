import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Shared helpers for the 3D neon city: seeded randomness (so the skyline is
// composed the same way on every visit), the neon palette, and a collector
// that merges thousands of small pieces into one mesh per material.

export const NEON = {
  violet: "#b866ff",
  purple: "#a43dff",
  blue: "#4d8bff",
  cyan: "#5ee7ff",
  pink: "#ff4fc8",
  amber: "#ffb65c",
  white: "#e6e2ff",
  red: "#ff3355",
} as const;

export const ACCENTS = [NEON.violet, NEON.blue, NEON.cyan, NEON.pink, NEON.purple] as const;

// Street layout (metres): road along -Z, a cross street with an overpass.
export const ROAD_HALF = 9;
export const WALL_X = 13;
export const CROSS_Z = -120;
export const CROSS_HALF = 13;
export const STREET_END = -340;

export type Rng = ReturnType<typeof makeRandom>;

export function makeRandom(seed: number) {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (min: number, max: number) => min + next() * (max - min),
    int: (min: number, max: number) => Math.floor(min + next() * (max - min + 1)),
    chance: (p: number) => next() < p,
    pick: <T>(list: readonly T[]) => list[Math.floor(next() * list.length)],
  };
}

/** Box whose base sits at `y`, centred on x/z. */
export function box(w: number, h: number, d: number, x = 0, y = 0, z = 0) {
  return new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);
}

/** Vertical cylinder whose base sits at `y`. */
export function cylinder(r: number, h: number, x = 0, y = 0, z = 0, sides = 12) {
  return new THREE.CylinderGeometry(r, r, h, sides).translate(x, y + h / 2, z);
}

/** Rotate around Y, then move into place. */
export function oriented<T extends THREE.BufferGeometry>(geo: T, x: number, y: number, z: number, ry = 0): T {
  if (ry) geo.rotateY(ry);
  geo.translate(x, y, z);
  return geo;
}

const scratch = new THREE.Color();

/** Bake one colour (values above 1 bloom) into a geometry's vertices. */
export function tint<T extends THREE.BufferGeometry>(geo: T, hex: string, intensity = 1): T {
  scratch.set(hex).multiplyScalar(intensity);
  const count = geo.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) colors.set([scratch.r, scratch.g, scratch.b], i * 3);
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return geo;
}

/** Fill a per-vertex float attribute with one value. */
export function setFloat(geo: THREE.BufferGeometry, name: string, value: number) {
  const count = geo.attributes.position.count;
  geo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count).fill(value), 1));
}

/** Gathers geometries per material key and merges each group into one mesh. */
export class Collector {
  private buckets = new Map<string, THREE.BufferGeometry[]>();

  add(key: string, geo: THREE.BufferGeometry) {
    const list = this.buckets.get(key);
    if (list) list.push(geo);
    else this.buckets.set(key, [geo]);
  }

  build(key: string, material: THREE.Material) {
    const list = this.buckets.get(key);
    if (!list?.length) return null;
    const merged = mergeGeometries(list);
    list.forEach((g) => g.dispose());
    this.buckets.delete(key);
    return merged ? new THREE.Mesh(merged, material) : null;
  }
}

export type Part = {
  object: THREE.Object3D;
  update?: (time: number, dt: number) => void;
};
