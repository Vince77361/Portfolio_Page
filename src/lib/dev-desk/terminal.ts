import * as THREE from "three";

// What the monitor shows: a short BIOS boot, then `./portfolio` and a start screen
// asking for one click, since a click is what carries the visitor into the
// screen. The script is a pure function of time, so skipping ahead simply asks
// for a later frame.

type Seg = [text: string, color: string];
type Row = Seg[] | { progress: number };
/** 0 hidden · 1 and 2 are the two frames of the blinking start prompt. */
type Cue = 0 | 1 | 2;

const C = {
  text: "#c6f6ff",
  dim: "#4f6d84",
  ok: "#5ee7ff",
  prompt: "#c98bff",
  punct: "#8193b8",
};

const check = (label: string, value: string): Seg[] => [
  [label.padEnd(5), C.dim],
  [value, C.text],
  [` ${".".repeat(Math.max(3, 30 - value.length))} `, C.dim],
  ["OK", C.ok],
];

const BIOS: [at: number, row: Seg[]][] = [
  [0, [["LYB//OS BIOS v26.12", C.text]]],
  [0.04, [["(C) 2026 LEE YUBI", C.dim]]],
  [0.08, []],
  [0.16, check("CPU", "HUMAN-1 @ 3 CUPS/DAY")],
  [0.28, check("RAM", "640K CONVENTIONAL")],
  [0.4, check("GPU", "NEON GRID 26")],
  [0.46, []],
];
const PROGRESS = { from: 0.5, to: 0.98 };
const CLEAR_AT = 1.06;

const PROMPT: Seg[] = [
  ["lee@lyb-os", C.prompt],
  [":", C.punct],
  ["~", C.ok],
  ["$ ", C.punct],
];
const CMD = "./portfolio";
const CMD_AT = 1.14;
const CHAR = 0.03;
const CUE_AT = CMD_AT + CMD.length * CHAR + 0.14;

/** When the start screen is up (seconds after the screen lights). */
export const SCRIPT_END = CUE_AT + 0.05;

function frameAt(t: number): { rows: Row[]; cursor: boolean; cue: Cue } {
  if (t < CLEAR_AT) {
    const rows: Row[] = BIOS.filter(([at]) => t >= at).map(([, row]) => row);
    if (t >= PROGRESS.from) {
      const p = Math.min(1, (t - PROGRESS.from) / (PROGRESS.to - PROGRESS.from));
      rows.push({ progress: Math.floor(p * 24) / 24 });
    }
    return { rows, cursor: false, cue: 0 };
  }
  const typed = Math.max(0, Math.min(CMD.length, Math.floor((t - CMD_AT) / CHAR)));
  const rows: Row[] = [[...PROMPT, ...(typed ? ([[CMD.slice(0, typed), C.text]] as Seg[]) : [])]];
  if (t < CUE_AT) return { rows, cursor: true, cue: 0 };
  rows.push([["READY.", C.ok]]);
  return { rows, cursor: false, cue: Math.floor((t - CUE_AT) / 0.6) % 2 === 0 ? 1 : 2 };
}

export function createTerminal(fonts: { terminal: string; arcade: string }, startLabel: string) {
  // drawn in a 1280 × 720 layout, at 1.6× that for a crisp picture
  const W = 1280;
  const H = 720;
  const SCALE = 1.6;
  const canvas = document.createElement("canvas");
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(SCALE, SCALE);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;

  const margin = 64;
  const top = 150;
  const lineHeight = 54;
  const font = `46px ${fonts.terminal}`;
  let signature = "";

  const glowText = (text: string, x: number, y: number, color: string, blur = 6) => {
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = blur * SCALE;
    ctx.fillText(text, x, y);
    ctx.shadowBlur = 0;
    return ctx.measureText(text).width;
  };

  const rule = (y: number) => {
    ctx.fillStyle = C.dim;
    ctx.globalAlpha = 0.5;
    ctx.fillRect(margin, y, W - margin * 2, 2);
    ctx.globalAlpha = 1;
  };

  // a stepped pixel arrow pointing right (dir 1) or left (dir -1)
  const arrow = (x: number, y: number, dir: 1 | -1) => {
    ctx.fillStyle = C.ok;
    ctx.shadowColor = C.ok;
    ctx.shadowBlur = 12 * SCALE;
    for (let i = 0; i < 4; i++) {
      const half = 28 - i * 7;
      ctx.fillRect(dir === 1 ? x + i * 8 : x - (i + 1) * 8, y - half, 8, half * 2);
    }
    ctx.shadowBlur = 0;
  };

  // the start prompt sits on the middle of the picture, where the camera dives in
  const drawCue = (cue: Cue) => {
    if (!cue) return;
    const cx = W / 2;
    ctx.font = `56px ${fonts.arcade}`;
    const width = ctx.measureText(startLabel).width;
    glowText(startLabel, cx - width / 2, 392, "#f1fdff", 7);
    if (cue === 1) {
      arrow(cx - width / 2 - 70, 364, 1);
      arrow(cx + width / 2 + 70, 364, -1);
    }
    ctx.font = font;
    const hint = "PORTFOLIO.EXE";
    glowText(hint, cx - ctx.measureText(hint).width / 2, 470, C.dim);

    rule(H - 96);
    glowText("WEB / MOBILE DEVELOPER", margin, H - 46, C.dim);
    const year = "2026";
    glowText(year, W - margin - ctx.measureText(year).width, H - 46, C.dim);
  };

  const draw = (rows: Row[], cursor: boolean, cue: Cue) => {
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, W, H);
    ctx.font = font;
    ctx.textBaseline = "alphabetic";

    // header bar
    glowText("LYB//OS 26.12", margin, 70, C.dim);
    const tty = "tty1";
    glowText(tty, W - margin - ctx.measureText(tty).width, 70, C.dim);
    rule(92);

    let x = margin;
    let y = top;
    rows.forEach((row) => {
      x = margin;
      if ("progress" in row) {
        x += glowText("LOADING PORTFOLIO ", x, y, C.text);
        const barW = 300;
        ctx.strokeStyle = C.ok;
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y - 32, barW, 32);
        ctx.fillStyle = C.ok;
        ctx.shadowColor = C.ok;
        ctx.shadowBlur = 12 * SCALE;
        ctx.fillRect(x + 4, y - 28, (barW - 8) * row.progress, 24);
        ctx.shadowBlur = 0;
        glowText(` ${Math.round(row.progress * 100)}%`, x + barW, y, C.text);
      } else {
        for (const [text, color] of row) x += glowText(text, x, y, color);
      }
      y += lineHeight;
    });
    if (cursor) {
      ctx.fillStyle = C.text;
      ctx.shadowColor = C.text;
      ctx.shadowBlur = 10 * SCALE;
      ctx.fillRect(x + 2, y - lineHeight - 36, ctx.measureText("M").width, 42);
      ctx.shadowBlur = 0;
    }
    drawCue(cue);
  };

  return {
    texture,
    width: W,
    height: H,
    /** Draws the frame for `t` seconds after power-on (only when it changed). */
    update(t: number) {
      const frame = frameAt(t);
      const next = JSON.stringify(frame);
      if (next === signature) return;
      signature = next;
      draw(frame.rows, frame.cursor, frame.cue);
      texture.needsUpdate = true;
    },
    /** Forces a redraw, e.g. once the web fonts have arrived. */
    invalidate() {
      signature = "";
    },
  };
}
