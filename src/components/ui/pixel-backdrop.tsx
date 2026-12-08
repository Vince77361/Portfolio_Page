"use client";

import { useEffect, useRef } from "react";

// Site-wide retro backdrop behind every section (the 3D hero covers it on the
// home page): 1-bit pixel-art icons drifting upward at three depths.

// How strongly the whole layer shows through.
const LAYER_OPACITY = 0.55;
const FPS = 30;

// 1-bit pixel art, "X" = lit.
const SPRITES = [
  [".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..."], // heart
  ["XXXXXXX.", "X.XXX.XX", "X.XXX..X", "X......X", "X.XXXX.X", "X.X..X.X", "XXXXXXXX"], // floppy
  ["...X...", "...X...", "..XXX..", "XXXXXXX", "..XXX..", "...X...", "...X..."], // sparkle
  [".XXXX.", "XX..XX", "X.XX.X", "X.XX.X", "X.XX.X", "XX..XX", ".XXXX."], // coin
  ["XXXXXXXXX", "X.......X", "X.X.....X", "X..X....X", "X.X..XX.X", "X.......X", "XXXXXXXXX", "...XXX..."], // monitor
  ["..XXX", ".XXX.", ".XX..", "XXXXX", "..XX.", ".XX..", ".X...", "X...."], // bolt
  ["X.....", "XX....", "XXX...", "XXXX..", "XXXXX.", "XXX...", "X.XX..", "...XX."], // cursor
];
const SPRITE_COLORS = ["184, 102, 255", "77, 139, 255", "94, 231, 255", "201, 143, 255"];
// Depth layers: pixel size, opacity, rise speed (px/s).
const LAYERS = [
  { px: 3, alpha: 0.16, speed: 9 },
  { px: 4, alpha: 0.24, speed: 15 },
  { px: 6, alpha: 0.32, speed: 24 },
];

type Sprite = {
  shape: string[];
  color: string;
  layer: (typeof LAYERS)[number];
  x: number;
  y: number;
  phase: number;
};

function pick<T>(list: T[]) {
  return list[Math.floor(Math.random() * list.length)];
}

function spawnSprite(width: number, y: number): Sprite {
  const layer = LAYERS[Math.random() < 0.5 ? 0 : Math.random() < 0.7 ? 1 : 2];
  return {
    shape: pick(SPRITES),
    color: pick(SPRITE_COLORS),
    layer,
    x: Math.random() * width,
    y,
    phase: Math.random() * Math.PI * 2,
  };
}

function drawSprite(ctx: CanvasRenderingContext2D, s: Sprite, t: number) {
  // Snap to the sprite's pixel size so it moves in retro steps.
  const px = s.layer.px;
  const x = Math.round((s.x + Math.sin(t * 0.4 + s.phase) * 12) / px) * px;
  const y = Math.round(s.y / px) * px;
  ctx.fillStyle = `rgba(${s.color}, ${s.layer.alpha})`;
  s.shape.forEach((row, ry) => {
    for (let rx = 0; rx < row.length; rx++) {
      if (row[rx] === "X") ctx.fillRect(x + rx * px, y + ry * px, px, px);
    }
  });
}

export default function PixelBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let sprites: Sprite[] = [];

    function setup() {
      w = window.innerWidth;
      h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas!.width = Math.round(w * dpr);
      canvas!.height = Math.round(h * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.max(10, Math.round((w * h) / 40000));
      sprites = Array.from({ length: count }, () => spawnSprite(w, Math.random() * h));
    }

    function frame(dt: number, t: number) {
      ctx!.clearRect(0, 0, w, h);
      for (const s of sprites) {
        s.y -= s.layer.speed * dt;
        const size = s.layer.px * 9;
        if (s.y < -size) Object.assign(s, spawnSprite(w, h + size));
        drawSprite(ctx!, s, t);
      }
    }

    // Nothing to show while the 3D hero fills the screen.
    function heroCoversScreen() {
      const hero = document.getElementById("hero");
      return !!hero && hero.getBoundingClientRect().bottom > window.innerHeight * 0.95;
    }

    setup();
    const start = performance.now();
    frame(0, 0);
    canvas.style.opacity = String(LAYER_OPACITY);

    let raf = 0;
    let last = start;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 1000 / FPS) return;
      const dt = Math.min((now - last) / 1000, 0.25);
      last = now;
      if (document.hidden || heroCoversScreen()) return;
      frame(dt, (now - start) / 1000);
    };
    if (!reduceMotion) raf = requestAnimationFrame(loop);

    let resizeFrame = 0;
    const onResize = () => {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => {
        setup();
        frame(0, (performance.now() - start) / 1000);
      });
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(resizeFrame);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
      <canvas
        ref={canvasRef}
        className="h-full w-full opacity-0 transition-opacity duration-1000"
      />
      {/* faint phosphor glow + CRT vignette, like a monitor behind the windows */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_50%_45%,rgba(120,70,255,0.05),transparent_70%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(4,3,14,0.6)_100%)]" />
    </div>
  );
}
