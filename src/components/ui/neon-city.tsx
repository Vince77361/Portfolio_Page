"use client";

import { useEffect, useRef } from "react";

// Night-city backdrop: static skyline (pre-rendered once) + live neon grid floor,
// rain, blinking antenna lights and a few flickering windows.

const HORIZON = 0.74; // horizon line as a share of canvas height

type Light = { x: number; y: number; phase: number };
type Flicker = { x: number; y: number; w: number; h: number; color: string; phase: number };
type Drop = { x: number; y: number; len: number; speed: number };

type Scene = {
  skyline: HTMLCanvasElement;
  lights: Light[];
  flickers: Flicker[];
  drops: Drop[];
};

const WINDOW_COLORS = ["#b866ff", "#7fb0ff", "#5ee7ff", "#dcbaff"];

// Deterministic PRNG so the skyline is the same on every visit.
function makeRandom(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildScene(w: number, h: number, dpr: number): Scene {
  const rand = makeRandom(1987);
  const hy = h * HORIZON;

  const skyline = document.createElement("canvas");
  skyline.width = Math.round(w * dpr);
  skyline.height = Math.round(h * dpr);
  const ctx = skyline.getContext("2d")!;
  ctx.scale(dpr, dpr);

  // Sky
  const sky = ctx.createLinearGradient(0, 0, 0, hy);
  sky.addColorStop(0, "#07061a");
  sky.addColorStop(0.55, "#0c0a2b");
  sky.addColorStop(1, "#24125e");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, hy);

  // Haze glow behind the city
  const haze = ctx.createRadialGradient(w / 2, hy, 0, w / 2, hy, w * 0.6);
  haze.addColorStop(0, "rgba(164,61,255,0.35)");
  haze.addColorStop(0.5, "rgba(43,102,255,0.12)");
  haze.addColorStop(1, "rgba(7,6,26,0)");
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, w, hy);

  // Stars
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = `rgba(220,215,255,${0.15 + rand() * 0.5})`;
    const s = rand() < 0.85 ? 1 : 2;
    ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * hy * 0.7), s, s);
  }

  const lights: Light[] = [];
  const flickers: Flicker[] = [];

  const drawLayer = (
    minH: number,
    maxH: number,
    minW: number,
    maxW: number,
    body: string,
    windowAlpha: number,
    front: boolean
  ) => {
    let x = -20;
    while (x < w + 20) {
      const bw = minW + rand() * (maxW - minW);
      const bh = h * (minH + rand() * (maxH - minH));
      const top = hy - bh;

      ctx.fillStyle = body;
      ctx.fillRect(x, top, bw, bh);
      // rim light on the roof
      ctx.fillStyle = front ? "rgba(184,102,255,0.35)" : "rgba(127,176,255,0.18)";
      ctx.fillRect(x, top, bw, 1);

      // Windows
      for (let wy = top + 8; wy < hy - 6; wy += front ? 11 : 9) {
        for (let wx = x + 5; wx < x + bw - 6; wx += front ? 9 : 7) {
          if (rand() > (front ? 0.62 : 0.7)) {
            const color = WINDOW_COLORS[Math.floor(rand() * WINDOW_COLORS.length)];
            ctx.globalAlpha = windowAlpha * (0.4 + rand() * 0.6);
            ctx.fillStyle = color;
            ctx.fillRect(wx, wy, front ? 3 : 2, front ? 4 : 3);
            if (front && rand() < 0.02) {
              flickers.push({ x: wx, y: wy, w: 3, h: 4, color, phase: rand() * 10 });
            }
          }
        }
      }
      ctx.globalAlpha = 1;

      if (front) {
        // Vertical neon sign
        if (rand() < 0.28 && bh > 70) {
          const sx = x + bw * (0.2 + rand() * 0.6);
          const sh = Math.min(bh * 0.5, 30 + rand() * 60);
          const sy = top + 10 + rand() * (bh - sh - 20);
          const color = rand() < 0.5 ? "#b866ff" : "#4d8bff";
          ctx.save();
          ctx.shadowColor = color;
          ctx.shadowBlur = 14;
          ctx.fillStyle = color;
          ctx.fillRect(sx, sy, 4, sh);
          ctx.restore();
        }
        // Antenna with a blinking light
        if (rand() < 0.3) {
          const ax = x + bw * (0.3 + rand() * 0.4);
          const ah = 10 + rand() * 24;
          ctx.fillStyle = body;
          ctx.fillRect(ax, top - ah, 2, ah);
          lights.push({ x: ax + 1, y: top - ah, phase: rand() * Math.PI * 2 });
        }
      }

      x += bw + (front ? rand() * 8 : rand() * 4);
    }
  };

  drawLayer(0.1, 0.28, 34, 90, "#151041", 0.45, false);
  drawLayer(0.05, 0.18, 46, 130, "#0a0824", 0.9, true);

  const dropCount = Math.round(w / 9);
  const drops: Drop[] = Array.from({ length: dropCount }, () => ({
    x: rand() * w,
    y: rand() * h,
    len: 8 + rand() * 16,
    speed: 360 + rand() * 360,
  }));

  return { skyline, lights, flickers, drops };
}

function drawGround(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  const hy = h * HORIZON;
  const cx = w / 2;

  const ground = ctx.createLinearGradient(0, hy, 0, h);
  ground.addColorStop(0, "#1b0f4a");
  ground.addColorStop(1, "#07061a");
  ctx.fillStyle = ground;
  ctx.fillRect(0, hy, w, h - hy);

  ctx.save();
  ctx.shadowBlur = 6;

  // Vertical lines converge toward the vanishing point
  ctx.strokeStyle = "rgba(184,102,255,0.6)";
  ctx.shadowColor = "rgba(184,102,255,0.9)";
  ctx.lineWidth = 1;
  const topGap = w / 70;
  const bottomGap = w / 9;
  for (let i = -14; i <= 14; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * topGap, hy);
    ctx.lineTo(cx + i * bottomGap, h);
    ctx.stroke();
  }

  // Horizontal lines rush toward the viewer
  ctx.strokeStyle = "rgba(77,139,255,0.75)";
  ctx.shadowColor = "rgba(43,102,255,1)";
  const offset = (t * 0.55) % 1;
  for (let k = 0; k < 16; k++) {
    const depth = k + 1 - offset;
    const y = hy + (h - hy) * (0.9 / depth);
    if (y > h || y < hy) continue;
    ctx.globalAlpha = Math.min(1, ((y - hy) / (h - hy)) * 4);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.restore();

  // Horizon glow
  const line = ctx.createLinearGradient(0, 0, w, 0);
  line.addColorStop(0, "rgba(184,102,255,0)");
  line.addColorStop(0.25, "#b866ff");
  line.addColorStop(0.5, "#5ee7ff");
  line.addColorStop(0.75, "#2b66ff");
  line.addColorStop(1, "rgba(43,102,255,0)");
  ctx.save();
  ctx.shadowColor = "rgba(120,90,255,0.9)";
  ctx.shadowBlur = 18;
  ctx.fillStyle = line;
  ctx.fillRect(0, hy - 1, w, 2);
  ctx.restore();
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  w: number,
  h: number,
  t: number,
  dt: number
) {
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(scene.skyline, 0, 0, w, h);

  // Flickering windows go dark for a beat now and then
  for (const f of scene.flickers) {
    const off = Math.sin(t * 3 + f.phase) > 0.85;
    ctx.fillStyle = off ? "#0a0824" : f.color;
    ctx.fillRect(f.x, f.y, f.w, f.h);
  }

  // Antenna lights
  for (const l of scene.lights) {
    const a = 0.25 + 0.75 * Math.max(0, Math.sin(t * 2.2 + l.phase));
    ctx.fillStyle = `rgba(94,231,255,${a})`;
    ctx.fillRect(l.x - 1.5, l.y - 1.5, 3, 3);
  }

  drawGround(ctx, w, h, t);

  // Rain
  ctx.strokeStyle = "rgba(150,175,255,0.22)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const d of scene.drops) {
    d.y += d.speed * dt;
    d.x -= d.speed * dt * 0.12;
    if (d.y > h) {
      d.y = -d.len;
      d.x = Math.random() * (w + 60);
    }
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - d.len * 0.12, d.y + d.len);
  }
  ctx.stroke();
}

export default function NeonCity({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let scene: Scene;
    let w = 0;
    let h = 0;
    let raf = 0;
    let visible = true;
    let last = performance.now();
    const start = last;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      scene = buildScene(w, h, dpr);
      drawFrame(ctx, scene, w, h, 0, 0);
    };

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      drawFrame(ctx, scene, w, h, (now - start) / 1000, dt);
      raf = requestAnimationFrame(loop);
    };

    const play = () => {
      if (reduceMotion || !visible || raf) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };
    const pause = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    resize();
    play();

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) play();
      else pause();
    });
    observer.observe(canvas);

    let resizeTimer = 0;
    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(resize, 120);
    };
    window.addEventListener("resize", onResize);

    return () => {
      pause();
      observer.disconnect();
      clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden className={`block ${className}`} />;
}
