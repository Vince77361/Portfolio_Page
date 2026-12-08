import * as THREE from "three";
import { NEON, type Rng } from "./shared";

// Canvas-drawn textures: tiling building facades (albedo + lit windows +
// roughness/metalness) and one atlas holding every neon sign.

function makeCanvas(width: number, height = width) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return [canvas, canvas.getContext("2d")!] as const;
}

/* ---------------------------------------------------------------- facades */

type FacadeSpec = {
  key: string;
  cols: number; // window bays per tile
  rows: number; // floors per tile
  bay: number; // metres per bay
  floor: number; // metres per floor
  wall: string;
  glass: string; // unlit glass (it is metallic, so this tints reflections)
  inset: [number, number, number, number]; // window rect inside a cell (0–1)
  panes: number; // mullion splits per window
  lit: number; // share of windows lit
  floorRun: number; // chance a whole floor glows in one colour
  colors: string[];
  wallRough: number;
  glassRough: number;
  glow: number; // emissive intensity
};

const COOL = ["#dfe6ff", "#a9c4ff", "#8fb4ff", "#c9a2ff"];

const FACADE_SPECS: FacadeSpec[] = [
  {
    key: "office", cols: 8, rows: 8, bay: 3, floor: 3.6,
    wall: "#12111f", glass: "#58688f", inset: [0.12, 0.2, 0.88, 0.82], panes: 2,
    lit: 0.36, floorRun: 0.12, colors: [...COOL, NEON.cyan], wallRough: 0.7, glassRough: 0.18, glow: 1.08,
  },
  {
    key: "bands", cols: 4, rows: 10, bay: 6, floor: 3.4,
    wall: "#0f0e1c", glass: "#506292", inset: [0, 0.3, 1, 0.8], panes: 3,
    lit: 0.4, floorRun: 0.2, colors: ["#cfdcff", "#9fbcff", NEON.violet], wallRough: 0.6, glassRough: 0.14, glow: 1.01,
  },
  {
    key: "strips", cols: 12, rows: 4, bay: 2, floor: 9,
    wall: "#0d0c18", glass: "#4a5a8c", inset: [0.3, 0.05, 0.7, 0.95], panes: 1,
    lit: 0.3, floorRun: 0.05, colors: [NEON.cyan, NEON.violet, NEON.blue, "#dfe6ff"], wallRough: 0.5, glassRough: 0.2, glow: 1.22,
  },
  {
    key: "resi", cols: 10, rows: 10, bay: 2.4, floor: 3,
    wall: "#161222", glass: "#4a4f70", inset: [0.2, 0.24, 0.8, 0.74], panes: 2,
    lit: 0.48, floorRun: 0, colors: [NEON.amber, "#ffd9a8", NEON.pink, NEON.cyan, NEON.violet, "#dfe6ff"],
    wallRough: 0.85, glassRough: 0.3, glow: 1.08,
  },
  {
    key: "glass", cols: 6, rows: 8, bay: 4, floor: 4,
    wall: "#0b0d1c", glass: "#6f82c0", inset: [0.03, 0.04, 0.97, 0.96], panes: 1,
    lit: 0.14, floorRun: 0.1, colors: ["#cfdcff", "#9fbcff", NEON.cyan], wallRough: 0.3, glassRough: 0.08, glow: 0.94,
  },
  {
    key: "mega", cols: 6, rows: 6, bay: 5, floor: 5,
    wall: "#110f19", glass: "#45486a", inset: [0.3, 0.34, 0.7, 0.7], panes: 1,
    lit: 0.34, floorRun: 0, colors: [NEON.amber, NEON.pink, "#ffd9a8", NEON.violet], wallRough: 0.9, glassRough: 0.35, glow: 1.15,
  },
  {
    // ground-floor shopfronts: one storey of display windows under a fascia
    key: "shop", cols: 4, rows: 1, bay: 4, floor: 4.5,
    wall: "#0e0c18", glass: "#4a4f70", inset: [0.06, 0.24, 0.94, 0.97], panes: 3,
    lit: 0.88, floorRun: 0, colors: [NEON.amber, "#ffe1b8", NEON.cyan, NEON.pink, NEON.violet, "#dfe6ff"],
    wallRough: 0.6, glassRough: 0.2, glow: 1.25,
  },
];

export type FacadeKey = "office" | "bands" | "strips" | "resi" | "glass" | "mega" | "shop";

export type Facade = {
  key: string;
  cols: number;
  rows: number;
  bay: number;
  floor: number;
  material: THREE.MeshStandardMaterial;
};

const FACADE_SIZE = 512;

// Roughness lives in green, metalness in blue (three.js convention).
const orm = (roughness: number, metalness: number) =>
  `rgb(0, ${Math.round(roughness * 255)}, ${Math.round(metalness * 255)})`;

function drawFacade(spec: FacadeSpec, rng: Rng, anisotropy: number): Facade {
  const [mapCanvas, map] = makeCanvas(FACADE_SIZE);
  const [glowCanvas, glow] = makeCanvas(FACADE_SIZE);
  const [ormCanvas, surface] = makeCanvas(FACADE_SIZE);

  map.fillStyle = spec.wall;
  map.fillRect(0, 0, FACADE_SIZE, FACADE_SIZE);
  glow.fillStyle = "#000";
  glow.fillRect(0, 0, FACADE_SIZE, FACADE_SIZE);
  surface.fillStyle = orm(spec.wallRough, 0.15);
  surface.fillRect(0, 0, FACADE_SIZE, FACADE_SIZE);

  const cw = FACADE_SIZE / spec.cols;
  const ch = FACADE_SIZE / spec.rows;
  const [ix0, iy0, ix1, iy1] = spec.inset;

  for (let r = 0; r < spec.rows; r++) {
    // spandrel panel seam under each floor
    map.fillStyle = "rgba(255, 255, 255, 0.045)";
    map.fillRect(0, r * ch + iy1 * ch + 1, FACADE_SIZE, 1);

    const run = rng.chance(spec.floorRun) ? rng.pick(spec.colors) : null;
    for (let c = 0; c < spec.cols; c++) {
      const x = Math.round(c * cw + ix0 * cw);
      const y = Math.round(r * ch + iy0 * ch);
      const w = Math.round((ix1 - ix0) * cw);
      const h = Math.round((iy1 - iy0) * ch);

      map.fillStyle = spec.glass;
      map.fillRect(x, y, w, h);
      surface.fillStyle = orm(spec.glassRough, 1);
      surface.fillRect(x, y, w, h);

      const lit = run ? rng.chance(0.86) : rng.chance(spec.lit);
      if (lit) {
        glow.globalAlpha = rng.range(0.45, 1);
        glow.fillStyle = run ?? rng.pick(spec.colors);
        glow.fillRect(x, y, w, h);
        glow.globalAlpha = 1;
        // ceiling shadow, then sometimes a half-drawn blind
        const shade = glow.createLinearGradient(0, y, 0, y + h);
        shade.addColorStop(0, "rgba(0, 0, 0, 0.6)");
        shade.addColorStop(0.55, "rgba(0, 0, 0, 0)");
        glow.fillStyle = shade;
        glow.fillRect(x, y, w, h);
        if (rng.chance(0.3)) {
          glow.fillStyle = "rgba(0, 0, 0, 0.65)";
          glow.fillRect(x, y, w, Math.round(h * rng.range(0.25, 0.6)));
        }
        // lit glass is not a mirror
        surface.fillStyle = orm(0.6, 0.2);
        surface.fillRect(x, y, w, h);
      }

      for (let p = 1; p < spec.panes; p++) {
        const mx = Math.round(x + (w * p) / spec.panes) - 1;
        map.fillStyle = spec.wall;
        map.fillRect(mx, y, 2, h);
        glow.fillStyle = "#000";
        glow.fillRect(mx, y, 2, h);
      }
    }
  }

  if (spec.key === "shop") dressShopfronts(glow, spec, rng);

  const texture = (canvas: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = anisotropy;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const ormTexture = texture(ormCanvas, false);

  return {
    key: spec.key,
    cols: spec.cols,
    rows: spec.rows,
    bay: spec.bay,
    floor: spec.floor,
    material: new THREE.MeshStandardMaterial({
      map: texture(mapCanvas, true),
      emissiveMap: texture(glowCanvas, true),
      emissive: 0xffffff,
      emissiveIntensity: spec.glow,
      roughnessMap: ormTexture,
      metalnessMap: ormTexture,
      roughness: 1,
      metalness: 1,
    }),
  };
}

/** Shelves, shoppers and a lit name board, drawn over the plain shop windows. */
function dressShopfronts(glow: CanvasRenderingContext2D, spec: FacadeSpec, rng: Rng) {
  const cw = FACADE_SIZE / spec.cols;
  const [ix0, iy0, ix1, iy1] = spec.inset;
  for (let c = 0; c < spec.cols; c++) {
    const x = c * cw + ix0 * cw;
    const w = (ix1 - ix0) * cw;
    const top = iy0 * FACADE_SIZE;
    const bottom = iy1 * FACADE_SIZE;
    // dark silhouettes inside the window
    glow.fillStyle = "rgba(0, 0, 0, 0.72)";
    for (let i = 0; i < 5; i++) {
      const sw = rng.range(0.08, 0.2) * w;
      const sh = rng.range(0.15, 0.5) * (bottom - top);
      glow.fillRect(x + rng.range(0, w - sw), bottom - sh, sw, sh);
    }
    // shelf lines
    glow.fillStyle = "rgba(0, 0, 0, 0.4)";
    for (let i = 1; i < 4; i++) glow.fillRect(x, top + ((bottom - top) * i) / 4, w, 3);
    // name board on the fascia, with dark blocks standing in for lettering
    glow.fillStyle = rng.pick(spec.colors);
    glow.globalAlpha = 0.9;
    glow.fillRect(x + w * 0.05, FACADE_SIZE * 0.05, w * 0.9, FACADE_SIZE * 0.13);
    glow.globalAlpha = 1;
    glow.fillStyle = "#000";
    for (let lx = x + w * 0.14; lx < x + w * 0.82; lx += rng.range(8, 15)) {
      glow.fillRect(lx, FACADE_SIZE * 0.085, rng.range(4, 8), FACADE_SIZE * 0.06);
    }
  }
}

export function createFacades(rng: Rng, anisotropy: number) {
  const facades = {} as Record<FacadeKey, Facade>;
  for (const spec of FACADE_SPECS) facades[spec.key as FacadeKey] = drawFacade(spec, rng, anisotropy);
  return facades;
}

/* ------------------------------------------------------------- sign atlas */

type SignStyle = "neon" | "box";
type SignSpec = [text: string, color: string, style: SignStyle];

const H_SIGNS: SignSpec[] = [
  ["LYB//DEV", NEON.cyan, "neon"],
  ["FULLSTACK", NEON.violet, "box"],
  ["NEON GRID", NEON.pink, "neon"],
  ["OPEN 24H", NEON.amber, "box"],
  ["NEXT.JS", NEON.white, "neon"],
  ["REACT", NEON.cyan, "box"],
  ["TYPESCRIPT", NEON.blue, "box"],
  ["FLUTTER", NEON.cyan, "neon"],
  ["NESTJS", NEON.pink, "box"],
  ["ARCADE", NEON.violet, "neon"],
  ["INSERT COIN", NEON.amber, "neon"],
  ["PLAYER 1", NEON.blue, "neon"],
  ["DATA CORE", NEON.violet, "box"],
  ["SEOUL", NEON.white, "box"],
  ["HOTEL", NEON.pink, "neon"],
  ["GO FIBER", NEON.cyan, "box"],
  [">_ TERMINAL", NEON.violet, "neon"],
  ["NIGHT MARKET", NEON.pink, "box"],
  ["SUPABASE", NEON.blue, "neon"],
  ["HIGH SCORE", NEON.amber, "box"],
];

const V_SIGNS: SignSpec[] = [
  ["이유비", NEON.cyan, "neon"],
  ["풀스택", NEON.violet, "box"],
  ["개발자", NEON.pink, "neon"],
  ["오락실", NEON.amber, "neon"],
  ["전자상가", NEON.blue, "box"],
  ["야시장", NEON.pink, "box"],
  ["네온", NEON.violet, "neon"],
  ["서울", NEON.white, "neon"],
  ["코드", NEON.cyan, "box"],
  ["24시", NEON.amber, "box"],
  ["피시방", NEON.blue, "neon"],
  ["노래방", NEON.pink, "neon"],
  ["호텔", NEON.violet, "box"],
  ["라면", NEON.amber, "neon"],
  ["약국", NEON.cyan, "neon"],
  ["커피", NEON.white, "box"],
  ["게임", NEON.violet, "neon"],
  ["LYB", NEON.cyan, "box"],
  ["DEV", NEON.pink, "box"],
  ["OPEN", NEON.amber, "neon"],
];

// 1-bit icons for the square signs, "X" = lit.
const ICONS: [rows: string[], color: string][] = [
  [[".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."], NEON.pink],
  [["..XXX", ".XXX.", ".XX..", "XXXXX", "..XX.", ".XX..", ".X...", "X...."], NEON.amber],
  [[".XXXX.", "XX..XX", "X.XX.X", "X.XX.X", "X.XX.X", "XX..XX", ".XXXX."], NEON.cyan],
  [["...X...", "..XXX..", "..XXX..", ".XXXXX.", ".XXXXX.", "XXXXXXX", "XXXXXXX"], NEON.violet],
  [[".XXXXX.", "X.....X", "X.X.X.X", "X.....X", "X.XXX.X", "X.....X", ".XXXXX."], NEON.cyan],
  [["..XXX..", "..XXX..", "..XXX..", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."], NEON.white],
  [["X.....", "XX....", "XXX...", "XXXX..", "XXXXX.", "XXX...", "X.XX..", "...XX."], NEON.blue],
  [["XXXXXXX.", "X.XXX.XX", "X.XXX..X", "X......X", "X.XXXX.X", "X.X..X.X", "XXXXXXXX"], NEON.violet],
];

const ATLAS = 2048;
const H_CELL = [512, 128] as const;
const V_CELL = [128, 512] as const;
const S_CELL = 256;
const V_TOP = 768;
const S_TOP = 1792;

export type Rect = { u0: number; v0: number; u1: number; v1: number };
export type SignKind = "h" | "v" | "s";
export type SignAtlas = {
  texture: THREE.CanvasTexture;
  rects: Record<SignKind, Rect[]>;
  redraw: () => void;
};
export type SignFonts = { latin: string; hangul: string };

function rect(x: number, y: number, w: number, h: number): Rect {
  const pad = 2;
  return {
    u0: (x + pad) / ATLAS,
    u1: (x + w - pad) / ATLAS,
    v0: 1 - (y + h - pad) / ATLAS,
    v1: 1 - (y + pad) / ATLAS,
  };
}

function drawPanel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, style: SignStyle) {
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  if (style === "box") {
    // lightbox: lit face, brighter in the middle
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
    const hot = ctx.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, Math.max(w, h) * 0.6);
    hot.addColorStop(0, "rgba(255, 255, 255, 0.4)");
    hot.addColorStop(1, "rgba(0, 0, 0, 0.25)");
    ctx.fillStyle = hot;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#07060f";
    ctx.lineWidth = 6;
    ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);
  } else {
    // dark board with a neon tube border
    ctx.fillStyle = "#07060f";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.strokeRect(x + 10, y + 10, w - 20, h - 20);
    ctx.shadowBlur = 0;
  }
}

function drawGlyph(ctx: CanvasRenderingContext2D, text: string, cx: number, cy: number, color: string, style: SignStyle) {
  if (style === "box") {
    ctx.fillStyle = "#07060f";
    ctx.fillText(text, cx, cy);
    return;
  }
  // tube: coloured glow, then a hot white core
  ctx.shadowColor = color;
  ctx.shadowBlur = 22;
  ctx.fillStyle = color;
  ctx.fillText(text, cx, cy);
  ctx.shadowBlur = 5;
  ctx.globalAlpha = 0.6;
  ctx.fillStyle = "#ffffff";
  ctx.fillText(text, cx, cy);
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
}

export function createSignAtlas(fonts: SignFonts, anisotropy: number): SignAtlas {
  const [canvas, ctx] = makeCanvas(ATLAS);
  const family = `${fonts.latin}, ${fonts.hangul}, sans-serif`;
  const rects: Record<SignKind, Rect[]> = { h: [], v: [], s: [] };

  H_SIGNS.forEach((_, i) => rects.h.push(rect((i % 4) * H_CELL[0], Math.floor(i / 4) * H_CELL[1], ...H_CELL)));
  V_SIGNS.forEach((_, i) => rects.v.push(rect((i % 16) * V_CELL[0], V_TOP + Math.floor(i / 16) * V_CELL[1], ...V_CELL)));
  ICONS.forEach((_, i) => rects.s.push(rect(i * S_CELL, S_TOP, S_CELL, S_CELL)));

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;

  function redraw() {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, ATLAS, ATLAS);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    H_SIGNS.forEach(([text, color, style], i) => {
      const [w, h] = H_CELL;
      const x = (i % 4) * w;
      const y = Math.floor(i / 4) * h;
      drawPanel(ctx, x, y, w, h, color, style);
      let size = 84;
      ctx.font = `700 ${size}px ${family}`;
      size = Math.min(size, (size * w * 0.84) / ctx.measureText(text).width);
      ctx.font = `700 ${size}px ${family}`;
      drawGlyph(ctx, text, x + w / 2, y + h / 2 + size * 0.04, color, style);
    });

    V_SIGNS.forEach(([text, color, style], i) => {
      const [w, h] = V_CELL;
      const x = (i % 16) * w;
      const y = V_TOP + Math.floor(i / 16) * h;
      drawPanel(ctx, x, y, w, h, color, style);
      const chars = [...text];
      const size = Math.min(w * 0.7, (h * 0.86) / chars.length);
      const pitch = Math.min(size * 1.12, (h * 0.86) / chars.length);
      ctx.font = `700 ${size}px ${family}`;
      chars.forEach((char, n) => {
        const cy = y + h / 2 + (n - (chars.length - 1) / 2) * pitch;
        drawGlyph(ctx, char, x + w / 2, cy, color, style);
      });
    });

    ICONS.forEach(([rows, color], i) => {
      const x = i * S_CELL;
      drawPanel(ctx, x, S_TOP, S_CELL, S_CELL, color, "neon");
      const px = Math.floor((S_CELL * 0.56) / Math.max(rows.length, rows[0].length));
      const ox = x + (S_CELL - rows[0].length * px) / 2;
      const oy = S_TOP + (S_CELL - rows.length * px) / 2;
      ctx.shadowColor = color;
      ctx.shadowBlur = 16;
      ctx.fillStyle = color;
      rows.forEach((row, ry) => {
        for (let rx = 0; rx < row.length; rx++) {
          if (row[rx] === "X") ctx.fillRect(ox + rx * px, oy + ry * px, px, px);
        }
      });
      ctx.shadowBlur = 0;
    });

    texture.needsUpdate = true;
  }

  redraw();
  return { texture, rects, redraw };
}

/** Soft round glow used for light haze around bright signs. */
export function createGlowTexture() {
  const [canvas, ctx] = makeCanvas(128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255, 255, 255, 1)");
  g.addColorStop(0.35, "rgba(255, 255, 255, 0.35)");
  g.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
