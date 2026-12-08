import * as THREE from "three";
import {
  ACCENTS,
  CROSS_HALF,
  CROSS_Z,
  NEON,
  STREET_END,
  WALL_X,
  box,
  cylinder,
  oriented,
  setFloat,
  tint,
  type Collector,
  type Rng,
} from "./shared";
import type { Facade, FacadeKey, SignAtlas, SignKind } from "./textures";

// Procedural architecture. Each archetype assembles a tower from facade
// volumes, dark trim, neon tubes, signs and screens, all pushed into the
// collector so the whole city ends up as a handful of draw calls.

export type CityContext = {
  rng: Rng;
  col: Collector;
  facades: Record<FacadeKey, Facade>;
  signs: SignAtlas;
  signCursor: Record<SignKind, number>;
};

type Lot = {
  cx: number;
  cz: number;
  wx: number; // extent along X (toward / away from the street)
  wz: number; // extent along Z (along the street)
  h: number;
  face: 1 | -1; // direction of the street from this lot
  detail: boolean; // street-level dressing only for front-row lots
};

const snap = (value: number, step: number) => Math.max(step, Math.round(value / step) * step);

/** Record the real (window-aligned) footprint so street dressing meets the wall. */
function fit(lot: Lot, wx: number, wz: number) {
  lot.wx = wx;
  lot.wz = wz;
}

/* ------------------------------------------------------------- primitives */

/** Box clad in a facade texture, with UVs scaled so windows keep their size. */
function facadeBox(
  ctx: CityContext,
  f: Facade,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  taper = 1
) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const tileW = f.bay * f.cols;
  const tileH = f.floor * f.rows;
  const shiftU = ctx.rng.int(0, f.cols - 1) / f.cols;
  const shiftV = ctx.rng.int(0, f.rows - 1) / f.rows;
  for (let i = 0; i < uv.count; i++) {
    const side = i >> 2; // 0,1 = ±X · 2,3 = ±Y · 4,5 = ±Z
    if (side === 2 || side === 3) uv.setXY(i, 0, 0); // roofs sample a dark wall texel
    else uv.setXY(i, (uv.getX(i) * (side < 2 ? d : w)) / tileW + shiftU, (uv.getY(i) * h) / tileH + shiftV);
  }
  if (taper !== 1) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) > 0) pos.setXYZ(i, pos.getX(i) * taper, pos.getY(i), pos.getZ(i) * taper);
    }
    geo.computeVertexNormals();
  }
  ctx.col.add(f.key, geo.translate(x, y + h / 2, z));
}

/** Round (or faceted, when `sides` is small) tower shaft. */
function facadeCylinder(ctx: CityContext, f: Facade, r: number, h: number, x: number, y: number, z: number, sides = 28) {
  let geo: THREE.BufferGeometry = new THREE.CylinderGeometry(r, r, h, sides);
  const uv = geo.attributes.uv;
  const torso = (sides + 1) * 2;
  const around = snap(2 * Math.PI * r, f.bay) / (f.bay * f.cols);
  for (let i = 0; i < uv.count; i++) {
    if (i < torso) uv.setXY(i, uv.getX(i) * around, (uv.getY(i) * h) / (f.floor * f.rows));
    else uv.setXY(i, 0, 0);
  }
  if (sides <= 8) {
    // faceted: give every face its own normals
    const flat = geo.toNonIndexed();
    flat.computeVertexNormals();
    flat.setIndex([...Array(flat.attributes.position.count).keys()]);
    geo.dispose();
    geo = flat;
  }
  ctx.col.add(f.key, geo.translate(x, y + h / 2, z));
}

export const trim = (ctx: CityContext, geo: THREE.BufferGeometry) => ctx.col.add("trim", geo);

export function neonBox(ctx: CityContext, w: number, h: number, d: number, x: number, y: number, z: number, hex: string, power = 2) {
  ctx.col.add("neon", tint(box(w, h, d, x, y, z), hex, power));
}

function neonRing(ctx: CityContext, r: number, x: number, y: number, z: number, hex: string, tube = 0.2, power = 2.4) {
  const geo = new THREE.TorusGeometry(r, tube, 6, 40).rotateX(Math.PI / 2).translate(x, y, z);
  ctx.col.add("neon", tint(geo, hex, power));
}

/** Neon tube around a rectangular roofline. */
function edgeRing(ctx: CityContext, x: number, y: number, z: number, w: number, d: number, hex: string) {
  const t = 0.22;
  neonBox(ctx, w + t, t, t, x, y, z + d / 2, hex);
  neonBox(ctx, w + t, t, t, x, y, z - d / 2, hex);
  neonBox(ctx, t, t, d + t, x + w / 2, y, z, hex);
  neonBox(ctx, t, t, d + t, x - w / 2, y, z, hex);
}

function spire(ctx: CityContext, x: number, y: number, z: number, length: number) {
  trim(ctx, box(0.45, length, 0.45, x, y, z));
  trim(ctx, box(2.4, 0.14, 0.14, x, y + length * 0.55, z));
  trim(ctx, box(1.5, 0.14, 0.14, x, y + length * 0.78, z));
  neonBox(ctx, 0.55, 0.55, 0.55, x, y + length, z, NEON.red, 5);
}

function roofKit(ctx: CityContext, x: number, y: number, z: number, w: number, d: number) {
  const { rng } = ctx;
  trim(ctx, box(w + 0.5, 0.6, d + 0.5, x, y, z)); // parapet
  const units = rng.int(1, 3);
  for (let i = 0; i < units; i++) {
    trim(ctx, box(rng.range(2, 4), rng.range(1.2, 2.4), rng.range(2, 4), x + rng.range(-w / 3, w / 3), y + 0.6, z + rng.range(-d / 3, d / 3)));
  }
  if (rng.chance(0.5)) trim(ctx, cylinder(1.5, 2.8, x + rng.range(-w / 4, w / 4), y + 1.4, z + rng.range(-d / 4, d / 4)));
  if (rng.chance(0.5)) spire(ctx, x + rng.range(-w / 4, w / 4), y + 0.6, z + rng.range(-d / 4, d / 4), rng.range(6, 14));
}

const SIGN_ASPECT: Record<SignKind, number> = { h: 4, v: 0.25, s: 1 };

/** A sign board from the atlas: dark casing plus one or two lit faces. */
export function signPanel(
  ctx: CityContext,
  kind: SignKind,
  height: number,
  x: number,
  y: number, // centre
  z: number,
  ry: number,
  twoSided = false,
  power = 1.35
) {
  const list = ctx.signs.rects[kind];
  const r = list[ctx.signCursor[kind]++ % list.length];
  const w = height * SIGN_ASPECT[kind];
  const casing = new THREE.BoxGeometry(w + 0.3, height + 0.3, 0.26);
  if (!twoSided) casing.translate(0, 0, -0.14);
  trim(ctx, oriented(casing, x, y, z, ry));

  const faces = twoSided ? [0, Math.PI] : [0];
  for (const turn of faces) {
    const geo = new THREE.PlaneGeometry(w, height);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, r.u0 + uv.getX(i) * (r.u1 - r.u0), r.v0 + uv.getY(i) * (r.v1 - r.v0));
    }
    tint(geo, "#ffffff", power);
    geo.translate(0, 0, twoSided ? 0.14 : 0.01);
    geo.rotateY(turn);
    ctx.col.add("sign", oriented(geo, x, y, z, ry));
  }
}

/** Animated video wall. kind: 0 mosaic · 1 equaliser · 2 ticker · 3 retro sun */
function screenPanel(ctx: CityContext, w: number, h: number, x: number, y: number, z: number, ry: number, kind: number) {
  trim(ctx, oriented(new THREE.BoxGeometry(w + 0.8, h + 0.8, 0.5).translate(0, 0, -0.27), x, y, z, ry));
  const geo = new THREE.PlaneGeometry(w, h);
  const count = geo.attributes.position.count;
  setFloat(geo, "aKind", kind);
  setFloat(geo, "aSeed", ctx.rng.next());
  const size = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) size.set([w, h], i * 2);
  geo.setAttribute("aSize", new THREE.BufferAttribute(size, 2));
  ctx.col.add("screen", oriented(geo, x, y, z, ry));
}

/** Angle that turns a +Z-facing panel toward the street. */
const towardStreet = (face: 1 | -1) => (face * Math.PI) / 2;

/* ------------------------------------------------------- street-level life */

function streetFront(ctx: CityContext, lot: Lot, accent: string) {
  const { rng } = ctx;
  const wallX = lot.cx + (lot.face * lot.wx) / 2;
  const z0 = lot.cz - lot.wz / 2;
  const z1 = lot.cz + lot.wz / 2;

  // a storey of lit shopfronts under an awning with a neon lip
  const shop = ctx.facades.shop;
  facadeBox(ctx, shop, 0.4, shop.floor, Math.max(shop.bay, Math.floor(lot.wz / shop.bay) * shop.bay), wallX + lot.face * 0.2, 0, lot.cz);
  trim(ctx, box(1.9, 0.25, lot.wz - 1, wallX + lot.face * 0.95, 4.5, lot.cz));
  neonBox(ctx, 0.12, 0.12, lot.wz - 1, wallX + lot.face * 1.9, 4.5, lot.cz, accent);

  // blade signs sticking out over the pavement, readable down the street
  const blades = rng.int(1, 2);
  for (let i = 0; i < blades; i++) {
    const height = rng.range(5, 10);
    const y = rng.range(7, Math.min(30, lot.h * 0.5)) + height / 2;
    const z = rng.range(z0 + 1.5, z1 - 1.5);
    const x = wallX + lot.face * (0.6 + height / 8);
    trim(ctx, box(0.7, 0.14, 0.14, wallX + lot.face * 0.35, y + height * 0.3, z));
    trim(ctx, box(0.7, 0.14, 0.14, wallX + lot.face * 0.35, y - height * 0.3, z));
    signPanel(ctx, "v", height, x, y, z, 0, true);
  }

  // shop name over the awning, plus the odd icon sign
  if (rng.chance(0.8)) signPanel(ctx, "h", rng.range(1.3, 2), wallX + lot.face * 0.2, 6.6, lot.cz + rng.range(-3, 3), towardStreet(lot.face));
  if (rng.chance(0.45)) signPanel(ctx, "s", 2.6, wallX + lot.face * 1.7, rng.range(6, 12), rng.range(z0 + 2, z1 - 2), 0, true);
}

/** Dressing on the face that looks back up the street, toward the camera. */
function cameraFace(ctx: CityContext, lot: Lot, w: number, top: number) {
  const { rng } = ctx;
  const z = lot.cz + lot.wz / 2;
  const roll = rng.next();
  if (roll < 0.35) {
    const height = Math.min(rng.range(14, 26), top * 0.4);
    signPanel(ctx, "v", height, lot.cx + lot.face * (w / 2 - height / 8 - 1.2), top - height / 2 - 4, z + 0.05, 0);
  } else if (roll < 0.6) {
    const sw = Math.min(w - 3, rng.range(9, 14));
    const sh = sw * rng.range(0.9, 1.5);
    screenPanel(ctx, sw, sh, lot.cx, top - sh / 2 - 5, z + 0.3, 0, rng.int(0, 3));
  } else if (roll < 0.8) {
    signPanel(ctx, "h", Math.min(3.2, (w - 3) / 4), lot.cx, top - 6, z + 0.05, 0);
  }
}

/** Billboard on stilts, angled a little toward the street. */
function rooftopBillboard(ctx: CityContext, lot: Lot, y: number) {
  const { rng } = ctx;
  const ry = lot.face * rng.range(0.15, 0.5);
  const x = lot.cx + lot.face * (lot.wx / 2 - 5);
  const z = lot.cz + lot.wz / 2 - 2;
  trim(ctx, box(0.3, 3.2, 0.3, x - 3, y, z - 0.4));
  trim(ctx, box(0.3, 3.2, 0.3, x + 3, y, z - 0.4));
  if (rng.chance(0.5)) screenPanel(ctx, 9, 5, x, y + 5.4, z, ry, rng.int(0, 2));
  else signPanel(ctx, "h", 2.6, x, y + 4.4, z, ry);
}

/* -------------------------------------------------------------- archetypes */

type Archetype = (ctx: CityContext, lot: Lot, accent: string) => void;

// Stepped tower with a glowing rim on every setback.
const setbackTower: Archetype = (ctx, lot, accent) => {
  const f = ctx.facades[ctx.rng.pick(["office", "resi", "strips"] as const)];
  const shares = ctx.rng.chance(0.5) ? [0.5, 0.3, 0.2] : [0.42, 0.26, 0.18, 0.14];
  let y = 0;
  shares.forEach((share, i) => {
    const scale = 1 - i * 0.2;
    const w = snap(lot.wx * scale, f.bay);
    const d = snap(lot.wz * scale, f.bay);
    const h = snap(lot.h * share, f.floor);
    if (i === 0) fit(lot, w, d);
    facadeBox(ctx, f, w, h, d, lot.cx, y, lot.cz);
    y += h;
    trim(ctx, box(w + 0.5, 0.5, d + 0.5, lot.cx, y, lot.cz));
    edgeRing(ctx, lot.cx, y + 0.5, lot.cz, w + 0.5, d + 0.5, accent);
    if (i === 0 && lot.detail) cameraFace(ctx, lot, w, y);
  });
  spire(ctx, lot.cx, y + 0.5, lot.cz, lot.h * 0.2);
};

// Plain slab with fins, a corner tube and a rooftop billboard.
const slabTower: Archetype = (ctx, lot, accent) => {
  const f = ctx.facades[ctx.rng.pick(["bands", "office", "glass"] as const)];
  const w = snap(lot.wx, f.bay);
  const d = snap(lot.wz, f.bay);
  const h = snap(lot.h, f.floor);
  fit(lot, w, d);
  facadeBox(ctx, f, w, h, d, lot.cx, 0, lot.cz);
  const wallX = lot.cx + (lot.face * w) / 2;
  for (let z = lot.cz - d / 2; z <= lot.cz + d / 2 + 0.1; z += f.bay * 2) {
    trim(ctx, box(0.7, h, 0.3, wallX + lot.face * 0.35, 0, z));
  }
  neonBox(ctx, 0.26, h * 0.92, 0.26, wallX + lot.face * 0.2, h * 0.04, lot.cz + d / 2 + 0.2, accent);
  roofKit(ctx, lot.cx, h, lot.cz, w, d);
  if (lot.detail) {
    cameraFace(ctx, lot, w, h);
    rooftopBillboard(ctx, lot, h + 0.6);
  }
};

// Round tower banded with neon rings and crowned by a floating halo.
const roundTower: Archetype = (ctx, lot, accent) => {
  const f = ctx.facades[ctx.rng.pick(["glass", "bands"] as const)];
  const r = Math.min(lot.wx, lot.wz) / 2 - 1;
  const podium = 7.2;
  fit(lot, snap(lot.wx, 3), snap(lot.wz, 3));
  facadeBox(ctx, ctx.facades.office, lot.wx, podium, lot.wz, lot.cx, 0, lot.cz);
  const h = snap(lot.h - podium, f.floor);
  facadeCylinder(ctx, f, r, h, lot.cx, podium, lot.cz);
  const bands = ctx.rng.int(3, 5);
  for (let i = 1; i <= bands; i++) neonRing(ctx, r + 0.25, lot.cx, podium + (h * i) / (bands + 0.5), lot.cz, accent);
  const top = podium + h;
  trim(ctx, cylinder(r * 0.7, 2.5, lot.cx, top, lot.cz, 20));
  neonRing(ctx, r * 0.95, lot.cx, top + 6, lot.cz, NEON.cyan, 0.28, 3);
  spire(ctx, lot.cx, top + 2.5, lot.cz, 12);
};

// Two slim towers tied together by lit sky bridges.
const twinTower: Archetype = (ctx, lot, accent) => {
  const f = ctx.facades[ctx.rng.pick(["glass", "strips"] as const)];
  const w = snap(lot.wx * 0.8, f.bay);
  const d = snap(lot.wz * 0.38, f.bay);
  const gap = lot.wz - d * 2;
  const offset = (d + gap) / 2;
  const podium = 8;
  facadeBox(ctx, ctx.facades.bands, snap(lot.wx, 6), podium, snap(lot.wz, 6), lot.cx, 0, lot.cz);
  fit(lot, snap(lot.wx, 6), snap(lot.wz, 6));
  [1, -1].forEach((side, i) => {
    const h = snap((lot.h - podium) * (i === 0 ? 1 : 0.86), f.floor);
    const z = lot.cz + side * offset;
    facadeBox(ctx, f, w, h, d, lot.cx, podium, z);
    edgeRing(ctx, lot.cx, podium + h + 0.1, z, w, d, accent);
    spire(ctx, lot.cx, podium + h, z, 8 + i * 5);
  });
  for (const share of [0.42, 0.68]) {
    const y = podium + (lot.h - podium) * share;
    trim(ctx, box(w * 0.5, 3, gap + 0.4, lot.cx, y, lot.cz));
    neonBox(ctx, w * 0.5, 0.16, gap, lot.cx, y - 0.2, lot.cz, NEON.cyan);
    neonBox(ctx, 0.12, 1.4, gap, lot.cx + (lot.face * w) / 4 + lot.face * 0.05, y + 0.8, lot.cz, NEON.white, 1.6);
  }
  if (lot.detail) cameraFace(ctx, lot, w, podium + (lot.h - podium) * 0.9);
};

// Tapering monolith with bright horizontal bands and a glowing crown.
const taperTower: Archetype = (ctx, lot, accent) => {
  const f = ctx.facades[ctx.rng.pick(["glass", "office"] as const)];
  const w = snap(lot.wx, f.bay);
  const d = snap(lot.wz, f.bay);
  const h = snap(lot.h, f.floor);
  fit(lot, w, d);
  const taper = ctx.rng.range(0.5, 0.7);
  facadeBox(ctx, f, w, h, d, lot.cx, 0, lot.cz, taper);
  for (const share of [0.33, 0.66, 1]) {
    const s = 1 - (1 - taper) * share;
    edgeRing(ctx, lot.cx, h * share, lot.cz, w * s + 0.2, d * s + 0.2, share === 1 ? NEON.white : accent);
  }
  trim(ctx, box(w * taper * 0.6, 3, d * taper * 0.6, lot.cx, h, lot.cz));
  spire(ctx, lot.cx, h + 3, lot.cz, lot.h * 0.16);
};

// Heavy podium, offset tower, a video wall and exposed service pipes.
const megaBlock: Archetype = (ctx, lot, accent) => {
  const { rng } = ctx;
  const f = ctx.facades[rng.pick(["mega", "resi"] as const)];
  const podium = snap(Math.min(20, lot.h * 0.3), f.floor);
  const w = snap(lot.wx, f.bay);
  const d = snap(lot.wz, f.bay);
  fit(lot, w, d);
  facadeBox(ctx, f, w, podium, d, lot.cx, 0, lot.cz);
  edgeRing(ctx, lot.cx, podium + 0.1, lot.cz, w, d, accent);

  const tw = snap(w * 0.72, f.bay);
  const td = snap(d * 0.8, f.bay);
  const th = snap(lot.h - podium, f.floor);
  const tx = lot.cx - (lot.face * (w - tw)) / 2;
  facadeBox(ctx, f, tw, th, td, tx, podium, lot.cz);
  roofKit(ctx, tx, podium + th, lot.cz, tw, td);

  const wallX = tx + (lot.face * tw) / 2;
  const sh = Math.min(th * 0.5, 22);
  screenPanel(ctx, td * 0.7, sh, wallX + lot.face * 0.3, podium + th * 0.55, lot.cz, towardStreet(lot.face), rng.int(0, 3));
  for (let i = 0; i < 3; i++) {
    trim(ctx, cylinder(0.35, th * rng.range(0.6, 0.95), wallX + lot.face * 0.4, podium, lot.cz + td / 2 - 1 - i * 1.1, 8));
  }
  neonBox(ctx, 0.3, 0.3, 0.3, wallX + lot.face * 0.4, podium + th * 0.95, lot.cz + td / 2 - 1, NEON.amber, 4);
  if (lot.detail) cameraFace(ctx, { ...lot, cx: tx }, tw, podium + th);
};

// Volumes stacked off-centre, each cantilever lit from below.
const stackedTower: Archetype = (ctx, lot, accent) => {
  const { rng } = ctx;
  const f = ctx.facades[rng.pick(["resi", "office", "mega"] as const)];
  const levels = rng.int(4, 6);
  let y = 0;
  for (let i = 0; i < levels; i++) {
    const scale = i === 0 ? 1 : rng.range(0.72, 0.95);
    const w = snap(lot.wx * scale, f.bay);
    const d = snap(lot.wz * scale, f.bay);
    const h = snap((lot.h / levels) * rng.range(0.85, 1.15), f.floor);
    const x = lot.cx + (i === 0 ? 0 : rng.range(-2, 2));
    const z = lot.cz + (i === 0 ? 0 : rng.range(-2, 2));
    if (i === 0) fit(lot, w, d);
    facadeBox(ctx, f, w, h, d, x, y, z);
    if (i > 0) neonBox(ctx, 0.14, 0.14, d, x + (lot.face * w) / 2 + lot.face * 0.1, y + 0.1, z, accent);
    y += h;
    trim(ctx, box(w + 0.4, 0.4, d + 0.4, x, y, z));
    y += 0.4;
    if (i === levels - 1) {
      roofKit(ctx, x, y, z, w, d);
      if (lot.detail) cameraFace(ctx, lot, w, y);
    }
  }
};

// Six-sided shaft with tubes running up the corners.
const hexTower: Archetype = (ctx, lot, accent) => {
  const f = ctx.facades[ctx.rng.pick(["strips", "glass"] as const)];
  const r = Math.min(lot.wx, lot.wz) / 2 - 0.5;
  const podium = 7.2;
  fit(lot, snap(lot.wx, 2.4), snap(lot.wz, 2.4));
  facadeBox(ctx, ctx.facades.resi, lot.wx, podium, lot.wz, lot.cx, 0, lot.cz);
  const h = snap(lot.h - podium, f.floor);
  facadeCylinder(ctx, f, r, h, lot.cx, podium, lot.cz, 6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    neonBox(ctx, 0.22, h * 0.7, 0.22, lot.cx + Math.sin(a) * (r + 0.1), podium + h * 0.3, lot.cz + Math.cos(a) * (r + 0.1), accent);
  }
  const top = podium + h;
  trim(ctx, cylinder(r * 0.6, 3, lot.cx, top, lot.cz, 6));
  neonRing(ctx, r * 0.8, lot.cx, top + 3.4, lot.cz, NEON.white, 0.22, 2.6);
  spire(ctx, lot.cx, top + 3, lot.cz, 14);
};

const ARCHETYPES: Archetype[] = [
  setbackTower,
  slabTower,
  roundTower,
  twinTower,
  taperTower,
  megaBlock,
  stackedTower,
  hexTower,
];

/* ------------------------------------------------------------------ layout */

/** Two rows of towers lining the boulevard, with a gap for the cross street. */
function boulevard(ctx: CityContext) {
  const { rng } = ctx;
  for (const face of [1, -1] as const) {
    const nearEdge = CROSS_Z + CROSS_HALF;
    const farEdge = CROSS_Z - CROSS_HALF;
    let z = 34;
    let previous = -1;
    while (z > STREET_END) {
      let depth = snap(rng.range(16, 30), 3);
      if (z > farEdge && z - depth < nearEdge) {
        // keep the junction clear: shorten the lot, or hop across
        const room = z - nearEdge;
        if (room < 12) {
          z = farEdge;
          continue;
        }
        depth = Math.floor(room / 3) * 3;
      }
      const wx = rng.range(18, 30);
      const lot: Lot = {
        cx: -face * (WALL_X + rng.range(0, 2.5) + wx / 2),
        cz: z - depth / 2,
        wx,
        wz: depth,
        h: rng.range(40, 82) + (rng.chance(0.32) ? rng.range(35, 90) : 0),
        face,
        detail: true,
      };
      let pick = rng.int(0, ARCHETYPES.length - 1);
      if (pick === previous) pick = (pick + 1) % ARCHETYPES.length;
      previous = pick;
      const accent = rng.pick(ACCENTS);
      ARCHETYPES[pick](ctx, lot, accent);
      streetFront(ctx, lot, accent);
      z -= depth + (rng.chance(0.25) ? rng.range(3, 6) : 0.6);
    }
  }
}

/** Taller megastructures behind the front row, for a layered skyline. */
function backRows(ctx: CityContext) {
  const { rng } = ctx;
  const tall: Archetype[] = [setbackTower, slabTower, roundTower, twinTower, taperTower, hexTower];
  for (const face of [1, -1] as const) {
    for (let z = -10; z > STREET_END - 80; z -= rng.range(34, 52)) {
      const wx = rng.range(26, 40);
      const lot: Lot = {
        cx: -face * rng.range(58, 120),
        cz: z,
        wx,
        wz: rng.range(26, 40),
        h: rng.range(120, 250),
        face,
        detail: false,
      };
      rng.pick(tall)(ctx, lot, rng.pick(ACCENTS));
    }
  }
}

/** The tower that closes the boulevard, carrying a giant screen. */
function landmark(ctx: CityContext) {
  const f = ctx.facades.glass;
  const z = STREET_END - 60;
  const lot: Lot = { cx: 0, cz: z, wx: 72, wz: 72, h: 300, face: 1, detail: false };
  facadeBox(ctx, ctx.facades.mega, 110, 20, 80, 0, 0, z);
  edgeRing(ctx, 0, 20.2, z, 110, 80, NEON.violet);
  facadeBox(ctx, f, lot.wx, lot.h, lot.wz, 0, 20, z, 0.42);
  for (const share of [0.25, 0.5, 0.75, 1]) {
    const s = 1 - 0.58 * share;
    edgeRing(ctx, 0, 20 + lot.h * share, z, lot.wx * s + 0.3, lot.wz * s + 0.3, share === 1 ? NEON.white : NEON.violet);
  }
  spire(ctx, -6, 320, z, 60);
  spire(ctx, 6, 320, z, 44);
  trim(ctx, box(2, 10, 1, -18, 20, z + 40));
  trim(ctx, box(2, 10, 1, 18, 20, z + 40));
  screenPanel(ctx, 46, 58, 0, 58, z + 40.6, 0, 3);
  signPanel(ctx, "h", 7, 0, 12, z + 40.3, 0, false, 2);
}

export function buildCity(ctx: CityContext) {
  boulevard(ctx);
  backRows(ctx);
  landmark(ctx);
}
