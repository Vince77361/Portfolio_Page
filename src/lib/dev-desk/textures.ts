import * as THREE from "three";

// Canvas-drawn textures for the desk scene: fine noise for plastics and
// plaster, a dark walnut grain for the desk, the out-of-focus city seen
// through the window, and the printed details (key legends, a sticky note).

export const PALETTE = {
  violet: "#b866ff",
  purple: "#a43dff",
  blue: "#4d8bff",
  cyan: "#5ee7ff",
  pink: "#ff4fc8",
  amber: "#ffb65c",
  white: "#e6e2ff",
} as const;

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext("2d")! };
}

function finish(texture: THREE.Texture, repeat: [number, number] = [1, 1], color = true) {
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(...repeat);
  texture.anisotropy = 8;
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Grey value noise: used as a bump map so plastic and paint catch the light unevenly. */
export function createNoiseTexture(size = 256) {
  const { c, ctx } = canvas(size, size);
  const image = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const v = 110 + Math.random() * 40;
    image.data.set([v, v, v, 255], i * 4);
  }
  ctx.putImageData(image, 0, 0);
  return finish(new THREE.CanvasTexture(c), [4, 4], false);
}

/** Dark walnut: long streaks of grain, plus a matching roughness map. */
export function createWoodTextures() {
  const w = 1024;
  const h = 256;
  const albedo = canvas(w, h);
  const rough = canvas(w, h);
  albedo.ctx.fillStyle = "#1c1210";
  albedo.ctx.fillRect(0, 0, w, h);
  rough.ctx.fillStyle = "#8a8a8a";
  rough.ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 420; i++) {
    const y = Math.random() * h;
    const amp = 2 + Math.random() * 6;
    const freq = 0.002 + Math.random() * 0.006;
    const phase = Math.random() * 10;
    const light = Math.random() < 0.5;
    albedo.ctx.strokeStyle = light ? `rgba(96,62,44,${0.05 + Math.random() * 0.12})` : `rgba(6,3,2,${0.1 + Math.random() * 0.2})`;
    rough.ctx.strokeStyle = light ? "rgba(170,170,170,0.12)" : "rgba(70,70,70,0.14)";
    albedo.ctx.lineWidth = rough.ctx.lineWidth = 0.6 + Math.random() * 2.2;
    for (const target of [albedo.ctx, rough.ctx]) {
      target.beginPath();
      for (let x = 0; x <= w; x += 16) {
        const yy = y + Math.sin(x * freq + phase) * amp;
        if (x === 0) target.moveTo(x, yy);
        else target.lineTo(x, yy);
      }
      target.stroke();
    }
  }
  return {
    map: finish(new THREE.CanvasTexture(albedo.c), [1.6, 3]),
    roughnessMap: finish(new THREE.CanvasTexture(rough.c), [1.6, 3], false),
  };
}

/** The city outside, thrown out of focus: soft discs of light over dark towers. */
export function createBokehTexture() {
  const w = 1024;
  const h = 640;
  const { c, ctx } = canvas(w, h);
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#05040f");
  sky.addColorStop(0.55, "#0d0828");
  sky.addColorStop(1, "#1a0c38");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // tower silhouettes, darker than the sky glow behind them
  for (let i = 0; i < 26; i++) {
    const bw = 40 + Math.random() * 90;
    const x = Math.random() * w - bw / 2;
    const top = h * (0.18 + Math.random() * 0.5);
    ctx.fillStyle = `rgba(4,3,12,${0.55 + Math.random() * 0.35})`;
    ctx.fillRect(x, top, bw, h - top);
  }

  const colors = [PALETTE.violet, PALETTE.blue, PALETTE.cyan, PALETTE.pink, PALETTE.amber, PALETTE.white];
  const disc = (x: number, y: number, r: number, color: string, alpha: number) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(0.55, color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  ctx.globalCompositeOperation = "lighter";
  // far windows: many small, dim discs
  for (let i = 0; i < 260; i++) {
    disc(Math.random() * w, h * (0.25 + Math.random() * 0.75), 3 + Math.random() * 7, colors[Math.floor(Math.random() * colors.length)], 0.15 + Math.random() * 0.3);
  }
  // near signs and lamps: few, large, soft
  for (let i = 0; i < 34; i++) {
    disc(Math.random() * w, h * (0.3 + Math.random() * 0.7), 16 + Math.random() * 34, colors[Math.floor(Math.random() * colors.length)], 0.12 + Math.random() * 0.2);
  }
  // two neon signs, smeared by the defocus
  for (const [x, y, sw, sh, color] of [
    [w * 0.22, h * 0.52, 150, 46, PALETTE.pink],
    [w * 0.7, h * 0.38, 60, 170, PALETTE.cyan],
  ] as const) {
    ctx.globalAlpha = 0.35;
    ctx.shadowColor = color;
    ctx.shadowBlur = 40;
    ctx.fillStyle = color;
    ctx.fillRect(x - sw / 2, y - sh / 2, sw, sh);
    ctx.shadowBlur = 0;
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  // shrink it: magnified back up on the window, everything turns to soft bokeh
  const small = canvas(w / 5, h / 5);
  small.ctx.imageSmoothingQuality = "high";
  small.ctx.drawImage(c, 0, 0, w / 5, h / 5);
  return finish(new THREE.CanvasTexture(small.c), [1, 1]);
}

/** Key legends printed on a transparent sheet laid over the key tops. */
export function createLegendTexture(keys: { x: number; z: number; label: string }[], width: number, depth: number) {
  const scale = 2400; // canvas pixels per metre
  const { c, ctx } = canvas(Math.round(width * scale), Math.round(depth * scale));
  ctx.fillStyle = "rgba(205, 200, 235, 0.78)";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `600 ${Math.round(0.0062 * scale)}px ui-monospace, Menlo, monospace`;
  for (const key of keys) {
    if (!key.label) continue;
    ctx.fillText(key.label, (key.x + width / 2) * scale, (key.z + depth / 2) * scale);
  }
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** A sticky note on the bezel, or a label on a floppy disk. */
export function createNoteTexture(lines: string[], paper = "#ff7fd0", ink = "#3a0d33") {
  const { c, ctx } = canvas(256, 256);
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, 256, 256);
  const fold = ctx.createLinearGradient(0, 0, 0, 256);
  fold.addColorStop(0, "rgba(0,0,0,0.12)");
  fold.addColorStop(0.2, "rgba(0,0,0,0)");
  ctx.fillStyle = fold;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = ink;
  ctx.font = "600 34px ui-monospace, Menlo, monospace";
  lines.forEach((line, i) => ctx.fillText(line, 22, 70 + i * 48));
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Soft round sprite for steam and dust. */
export function createSoftDot() {
  const { c, ctx } = canvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
