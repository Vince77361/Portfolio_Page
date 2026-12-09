import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { PALETTE, createLegendTexture, createNoteTexture } from "./textures";

// Everything on and around the desk, modelled in metres: a thin-bezel monitor, a 60%
// keyboard, mouse, mug, floppy disks, a plant, the wall with its window and
// a neon </> sign. Builders return plain Object3Ds; the scene adds lights.

export const DESK_Y = 0.74;

export type Materials = ReturnType<typeof createMaterials>;

export function createMaterials(noise: THREE.Texture, wood: { map: THREE.Texture; roughnessMap: THREE.Texture }) {
  return {
    plastic: new THREE.MeshStandardMaterial({ color: "#1c1a26", roughness: 0.58, bumpMap: noise, bumpScale: 0.12 }),
    plasticDark: new THREE.MeshStandardMaterial({ color: "#0c0b11", roughness: 0.7 }),
    // the monitor: a near-black housing on a brushed dark-metal stand
    bezel: new THREE.MeshStandardMaterial({ color: "#07070a", roughness: 0.42 }),
    stand: new THREE.MeshStandardMaterial({ color: "#2a2932", roughness: 0.38, metalness: 0.85 }),
    keycap: new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.5, bumpMap: noise, bumpScale: 0.08 }),
    desk: new THREE.MeshPhysicalMaterial({
      map: wood.map,
      roughnessMap: wood.roughnessMap,
      roughness: 0.72,
      // kept low: seen at a grazing angle, the screen would mirror off the wood as a white slab
      specularIntensity: 0.3,
    }),
    felt: new THREE.MeshStandardMaterial({ color: "#16121f", roughness: 1, bumpMap: noise, bumpScale: 0.6 }),
    wall: new THREE.MeshStandardMaterial({ color: "#15121f", roughness: 0.94, bumpMap: noise, bumpScale: 0.45 }),
    metal: new THREE.MeshStandardMaterial({ color: "#9c9aac", roughness: 0.32, metalness: 1 }),
    frame: new THREE.MeshStandardMaterial({ color: "#0b0a10", roughness: 0.42, metalness: 0.6 }),
    ceramic: new THREE.MeshPhysicalMaterial({ color: "#2b2542", roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 }),
    coffee: new THREE.MeshPhysicalMaterial({ color: "#0d0604", roughness: 0.05, clearcoat: 1 }),
    leaf: new THREE.MeshStandardMaterial({ color: "#1d5a3a", roughness: 0.5, side: THREE.DoubleSide }),
    rubber: new THREE.MeshStandardMaterial({ color: "#0d0c12", roughness: 0.75 }),
  };
}

function rounded(w: number, h: number, d: number, r: number, segments = 3) {
  return new RoundedBoxGeometry(w, h, d, segments, Math.min(r, w / 2, h / 2, d / 2));
}

function mesh(geo: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  return m;
}

/* ───────────── room ───────────── */

export const WINDOW = { x0: 0.38, x1: 1.7, y0: 0.95, y1: 2.05, z: -0.62 };

export function buildRoom(m: Materials) {
  const room = new THREE.Group();
  const { x0, x1, y0, y1, z } = WINDOW;
  const t = 0.12; // wall thickness
  const wall = (ax: number, bx: number, ay: number, by: number) =>
    room.add(mesh(new THREE.BoxGeometry(bx - ax, by - ay, t), m.wall, (ax + bx) / 2, (ay + by) / 2, z - t / 2));
  wall(-3.5, x0, 0, 3.4);
  wall(x1, 3.5, 0, 3.4);
  wall(x0, x1, 0, y0);
  wall(x0, x1, y1, 3.4);

  // window frame: outer casing, a centre mullion and a transom
  const bar = (w: number, h: number, x: number, y: number) =>
    room.add(mesh(new THREE.BoxGeometry(w, h, 0.05), m.frame, x, y, z - 0.07));
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  bar(x1 - x0, 0.03, cx, y0 + 0.015);
  bar(x1 - x0, 0.03, cx, y1 - 0.015);
  bar(0.03, y1 - y0, x0 + 0.015, cy);
  bar(0.03, y1 - y0, x1 - 0.015, cy);
  bar(0.024, y1 - y0, cx, cy);
  bar(x1 - x0, 0.02, cx, y0 + (y1 - y0) * 0.62);
  // sill
  room.add(mesh(rounded(x1 - x0 + 0.08, 0.025, 0.1, 0.006), m.frame, cx, y0 - 0.005, z + 0.02));

  // LED strip along the wall just above the desk: lights the wall from below
  const strip = new THREE.Mesh(
    new THREE.BoxGeometry(3.0, 0.006, 0.006),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(PALETTE.purple).multiplyScalar(1.1) })
  );
  strip.position.set(0, DESK_Y + 0.03, z + 0.006);
  room.add(strip);

  return room;
}

/* ───────────── desk ───────────── */

export function buildDesk(m: Materials) {
  const desk = new THREE.Group();
  // deep enough that the desk runs out of frame toward the camera
  const top = mesh(rounded(3.2, 0.036, 2.6, 0.01), m.desk, 0, DESK_Y - 0.018, 0.71);
  top.receiveShadow = true;
  desk.add(top);
  const mat = mesh(rounded(0.86, 0.003, 0.3, 0.0015, 2), m.felt, 0.04, DESK_Y + 0.0015, 0.04);
  mat.receiveShadow = true;
  desk.add(mat);
  return desk;
}

/* ───────────── monitor ───────────── */

export const SCREEN = { w: 0.7, h: 0.394 }; // a 32-inch 16:9 panel
const BEZEL = { edge: 0.005, chin: 0.014 };
const LIFT = 0.075; // gap between the desk and the bottom of the panel
/** Overall size of the monitor on its stand, for framing the camera. */
export const MONITOR = { w: SCREEN.w + BEZEL.edge * 2, h: LIFT + BEZEL.chin + SCREEN.h + BEZEL.edge };

export function buildMonitor(m: Materials) {
  const group = new THREE.Group();
  const panel = { w: MONITOR.w, h: MONITOR.h - LIFT, d: 0.012 };
  const panelY = LIFT + panel.h / 2;
  const screenY = LIFT + BEZEL.chin + SCREEN.h / 2;
  const front = panel.d / 2;

  // the housing: a thin slab, with the electronics in a shallower block behind it
  group.add(mesh(rounded(panel.w, panel.h, panel.d, 0.004, 4), m.bezel, 0, panelY, 0));
  group.add(mesh(rounded(panel.w * 0.6, panel.h * 0.62, 0.034, 0.014, 4), m.plastic, 0, panelY - 0.01, -0.02));

  // the picture, drawn by the panel shader
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h));
  screen.position.set(0, screenY, front + 0.0004);
  group.add(screen);

  // chin: a small maker's mark and the power LED
  group.add(mesh(new THREE.BoxGeometry(0.026, 0.003, 0.001), m.stand, 0, LIFT + BEZEL.chin / 2, front));
  const ledMaterial = new THREE.MeshBasicMaterial({ color: "#000000" });
  group.add(mesh(new THREE.SphereGeometry(0.0022, 12, 8), ledMaterial, panel.w / 2 - 0.022, LIFT + BEZEL.chin / 2, front));

  // a light bar under the chin washes the desk
  const bar = new THREE.Mesh(
    new THREE.BoxGeometry(panel.w * 0.5, 0.003, 0.004),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(PALETTE.violet).multiplyScalar(1.5) })
  );
  bar.position.set(0, LIFT - 0.0025, -0.002);
  group.add(bar);

  // stand: a slim neck on two splayed feet
  const neckH = LIFT + panel.h * 0.45;
  group.add(mesh(rounded(0.05, neckH, 0.014, 0.004), m.stand, 0, neckH / 2, -0.042));
  for (const side of [-1, 1]) {
    const leg = mesh(rounded(0.27, 0.01, 0.034, 0.004), m.stand, side * 0.105, 0.005, -0.005);
    leg.rotation.y = side * -0.42;
    group.add(leg);
  }

  return { group, screen, led: ledMaterial, screenY };
}

/* ───────────── keyboard (60%) ───────────── */

const ROWS: [string, number][][] = [
  [["esc", 1], ["1", 1], ["2", 1], ["3", 1], ["4", 1], ["5", 1], ["6", 1], ["7", 1], ["8", 1], ["9", 1], ["0", 1], ["-", 1], ["=", 1], ["⌫", 2]],
  [["tab", 1.5], ["Q", 1], ["W", 1], ["E", 1], ["R", 1], ["T", 1], ["Y", 1], ["U", 1], ["I", 1], ["O", 1], ["P", 1], ["[", 1], ["]", 1], ["\\", 1.5]],
  [["caps", 1.75], ["A", 1], ["S", 1], ["D", 1], ["F", 1], ["G", 1], ["H", 1], ["J", 1], ["K", 1], ["L", 1], [";", 1], ["'", 1], ["enter", 2.25]],
  [["shift", 2.25], ["Z", 1], ["X", 1], ["C", 1], ["V", 1], ["B", 1], ["N", 1], ["M", 1], [",", 1], [".", 1], ["/", 1], ["shift", 2.75]],
  [["ctrl", 1.25], ["opt", 1.25], ["cmd", 1.25], ["", 6.25], ["cmd", 1.25], ["opt", 1.25], ["fn", 1.25], ["ctrl", 1.25]],
];

export function buildKeyboard(m: Materials) {
  const group = new THREE.Group();
  const u = 0.0186;
  const width = 15 * u + 0.016;
  const depth = 5 * u + 0.016;
  group.add(mesh(rounded(width, 0.018, depth, 0.006), m.plasticDark, 0, 0.009, 0));

  const keys: { x: number; z: number; w: number; label: string; tone: string }[] = [];
  ROWS.forEach((row, r) => {
    let x = -7.5 * u;
    for (const [label, size] of row) {
      const tone =
        label === "esc" ? PALETTE.violet : label === "enter" ? "#3aa9c0" : size > 1 || label === "" ? "#16141d" : "#26232f";
      keys.push({ x: x + (size * u) / 2, z: (r - 2) * u, w: size * u - 0.0022, label, tone });
      x += size * u;
    }
  });

  const capHeight = 0.009;
  const cap = rounded(1, capHeight, 0.0164, 0.0022, 2);
  const caps = new THREE.InstancedMesh(cap, m.keycap, keys.length);
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  keys.forEach((key, i) => {
    matrix.makeScale(key.w, 1, 1).setPosition(key.x, 0.018 + capHeight / 2, key.z);
    caps.setMatrixAt(i, matrix);
    caps.setColorAt(i, color.set(key.tone));
  });
  group.add(caps);

  // legends: one transparent sheet over every key top, faintly backlit
  const legend = createLegendTexture(keys, width, depth);
  const sheet = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshStandardMaterial({
      map: legend,
      emissiveMap: legend,
      emissive: new THREE.Color(PALETTE.violet),
      emissiveIntensity: 0.35,
      transparent: true,
      depthWrite: false,
      roughness: 0.6,
    })
  );
  sheet.rotation.x = -Math.PI / 2;
  sheet.position.y = 0.018 + capHeight + 0.0004;
  group.add(sheet);

  return group;
}

/* ───────────── small things ───────────── */

export function buildMouse(m: Materials) {
  const group = new THREE.Group();
  const shell = mesh(new THREE.SphereGeometry(1, 32, 20), m.plastic, 0, 0.004, 0);
  shell.scale.set(0.031, 0.02, 0.054);
  const wheel = mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.004, 16), m.rubber, 0, 0.022, -0.022);
  wheel.rotation.z = Math.PI / 2;
  group.add(shell, wheel);
  return group;
}

export function buildMug(m: Materials) {
  const group = new THREE.Group();
  const profile = [
    [0, 0],
    [0.034, 0],
    [0.037, 0.004],
    [0.038, 0.05],
    [0.04, 0.094],
    [0.0375, 0.096],
    [0.0355, 0.05],
    [0.0335, 0.012],
    [0, 0.012],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  group.add(mesh(new THREE.LatheGeometry(profile, 56), m.ceramic));
  const handle = mesh(new THREE.TorusGeometry(0.023, 0.0055, 14, 28, Math.PI), m.ceramic, 0.037, 0.05, 0);
  handle.rotation.z = -Math.PI / 2;
  group.add(handle);
  const coffee = mesh(new THREE.CircleGeometry(0.0355, 40), m.coffee, 0, 0.074, 0);
  coffee.rotation.x = -Math.PI / 2;
  group.add(coffee);
  return group;
}

export function buildFloppies(m: Materials) {
  const group = new THREE.Group();
  const labels: [string[], string][] = [
    [["SRC", "v2.6"], "#ffd36e"],
    [["ASSETS"], "#9ee8ff"],
    [["BOOT", "DISK"], "#e6e2ff"],
  ];
  labels.forEach(([text, paper], i) => {
    const disk = new THREE.Group();
    disk.add(mesh(rounded(0.09, 0.0033, 0.094, 0.0012, 2), m.plasticDark, 0, 0.00165, 0));
    disk.add(mesh(new THREE.BoxGeometry(0.048, 0.0036, 0.03), m.metal, 0.004, 0.0018, -0.031));
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(0.066, 0.05),
      new THREE.MeshStandardMaterial({ map: createNoteTexture(text, paper, "#1b1530"), roughness: 0.85 })
    );
    label.rotation.x = -Math.PI / 2;
    label.position.set(0, 0.0035, 0.016);
    disk.add(label);
    disk.position.y = i * 0.0034;
    disk.rotation.y = [0.12, -0.2, 0.32][i];
    group.add(disk);
  });
  return group;
}

export function buildPlant(m: Materials) {
  const group = new THREE.Group();
  group.add(mesh(new THREE.CylinderGeometry(0.052, 0.042, 0.1, 40), m.ceramic, 0, 0.05, 0));
  const soil = mesh(new THREE.CircleGeometry(0.048, 32), m.rubber, 0, 0.094, 0);
  soil.rotation.x = -Math.PI / 2;
  group.add(soil);
  // snake-plant blades: flattened cones fanning out
  const blades = [0.3, 0.24, 0.36, 0.2, 0.28, 0.22, 0.33, 0.26, 0.18];
  blades.forEach((h, i) => {
    const blade = mesh(new THREE.ConeGeometry(0.03, h, 4, 1), m.leaf);
    blade.geometry.translate(0, h / 2, 0);
    blade.scale.z = 0.16;
    const a = (i / blades.length) * Math.PI * 2;
    blade.position.set(Math.cos(a) * 0.02, 0.09, Math.sin(a) * 0.02);
    blade.rotation.set(Math.sin(a) * 0.28, a * 1.7, -Math.cos(a) * 0.28);
    group.add(blade);
  });
  return group;
}

/** Cable from a point, sagging onto the desk and away behind it. */
export function buildCable(m: Materials, points: [number, number, number][]) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 64, 0.0028, 8), m.rubber);
}

/** Neon tubing bent into </>, standing off the wall on four pins. */
export function buildNeonSign(m: Materials) {
  const group = new THREE.Group();
  const strokes: [number, number][][] = [
    [[0.1, 0.2], [0, 0.1], [0.1, 0]],
    [[0.14, 0], [0.22, 0.2]],
    [[0.26, 0.2], [0.36, 0.1], [0.26, 0]],
  ];
  const tube = new THREE.MeshBasicMaterial({ color: new THREE.Color(PALETTE.violet).multiplyScalar(2.2) });
  const r = 0.0055;
  for (const stroke of strokes) {
    const path = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 1; i < stroke.length; i++) {
      path.add(new THREE.LineCurve3(new THREE.Vector3(...stroke[i - 1], 0), new THREE.Vector3(...stroke[i], 0)));
    }
    group.add(new THREE.Mesh(new THREE.TubeGeometry(path, 24 * (stroke.length - 1), r, 10), tube));
    for (const [x, y] of stroke) group.add(mesh(new THREE.SphereGeometry(r, 12, 8), tube, x, y, 0));
  }
  for (const [x, y] of [[0.05, 0.05], [0.05, 0.15], [0.31, 0.05], [0.31, 0.15]]) {
    const pin = mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.03, 8), m.metal, x, y, -0.015);
    pin.rotation.x = Math.PI / 2;
    group.add(pin);
  }
  group.position.x = -0.18; // centre the glyphs on the group origin
  const holder = new THREE.Group();
  holder.add(group);
  return holder;
}
