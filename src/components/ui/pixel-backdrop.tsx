"use client";

import { useEffect, useRef } from "react";

// Site-wide retro backdrop behind every section (the 3D hero covers it on the
// home page): a see-through grid whose cells light up like a contribution
// graph, with a snake roaming the grid and eating the lit cells.

const GRID = 32; // px between grid lines; cells sit inside each square
const INSET = 4; // gap between a cell and the grid lines around it
const FPS = 5; // snake steps per second
const LAYER_OPACITY = 0.55; // how strongly the cells show through

const TARGET_LIT = 0.1; // share of cells kept lit
const SNAKE_MIN = 5;
const SNAKE_MAX = 9;
const FLASH_FRAMES = 3;

// Contribution levels 1–4 (0 = empty, only the grid line shows).
const LEVEL_COLORS = [
  "",
  "rgba(43, 102, 255, 0.14)",
  "rgba(108, 18, 196, 0.26)",
  "rgba(164, 61, 255, 0.32)",
  "rgba(201, 143, 255, 0.4)",
];
const CYAN = "94, 231, 255";

type Point = { x: number; y: number };

const DIRECTIONS: Point[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

function randomLevel() {
  const r = Math.random();
  return r < 0.45 ? 1 : r < 0.75 ? 2 : r < 0.92 ? 3 : 4;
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
    let cols = 0;
    let rows = 0;
    let levels = new Uint8Array(0);
    let lit = 0;
    let snake: Point[] = [];
    let dir: Point = { x: 1, y: 0 };
    let length = SNAKE_MIN;
    let flashes: { i: number; ttl: number }[] = [];

    const idx = (p: Point) => p.y * cols + p.x;
    const wrap = (p: Point): Point => ({ x: (p.x + cols) % cols, y: (p.y + rows) % rows });

    function lightRandomCell() {
      const i = Math.floor(Math.random() * levels.length);
      if (levels[i] === 0) {
        levels[i] = randomLevel();
        lit++;
      }
    }

    function setup() {
      w = window.innerWidth;
      h = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas!.width = Math.round(w * dpr);
      canvas!.height = Math.round(h * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

      cols = Math.ceil(w / GRID);
      rows = Math.ceil(h / GRID);
      levels = new Uint8Array(cols * rows);
      lit = 0;
      flashes = [];
      while (lit < levels.length * TARGET_LIT) lightRandomCell();

      const start = { x: Math.floor(cols * 0.2), y: Math.floor(rows * 0.6) };
      snake = Array.from({ length: SNAKE_MIN }, (_, i) => wrap({ x: start.x - i, y: start.y }));
      length = SNAKE_MIN;
      dir = { x: 1, y: 0 };
    }

    // Head for the nearest lit cell most of the time, wander otherwise.
    function chooseDirection() {
      const head = snake[0];
      let target: Point | null = null;
      let bestDist = Infinity;
      for (let dy = -8; dy <= 8; dy++) {
        for (let dx = -8; dx <= 8; dx++) {
          const d = Math.abs(dx) + Math.abs(dy);
          if (d === 0 || d >= bestDist) continue;
          if (levels[idx(wrap({ x: head.x + dx, y: head.y + dy }))] > 0) {
            bestDist = d;
            target = { x: dx, y: dy };
          }
        }
      }
      const options = DIRECTIONS.filter((o) => !(o.x === -dir.x && o.y === -dir.y));
      if (target && Math.random() > 0.15) {
        const goal = target;
        const dist = (o: Point) => Math.abs(goal.x - o.x) + Math.abs(goal.y - o.y);
        dir = options.sort((a, b) => dist(a) - dist(b))[0];
      } else if (Math.random() < 0.3) {
        dir = options[Math.floor(Math.random() * options.length)];
      }
    }

    function step() {
      chooseDirection();
      const head = wrap({ x: snake[0].x + dir.x, y: snake[0].y + dir.y });
      snake.unshift(head);
      const i = idx(head);
      if (levels[i] > 0) {
        levels[i] = 0;
        lit--;
        flashes.push({ i, ttl: FLASH_FRAMES });
        length = Math.min(SNAKE_MAX, length + 1);
      } else if (Math.random() < 0.03) {
        length = Math.max(SNAKE_MIN, length - 1);
      }
      while (snake.length > length) snake.pop();

      if (lit < levels.length * TARGET_LIT) lightRandomCell();
      // let one lit cell change shade now and then, like new activity
      const k = Math.floor(Math.random() * levels.length);
      if (levels[k] > 0) levels[k] = randomLevel();
      flashes = flashes.filter((f) => --f.ttl > 0);
    }

    function fillCell(i: number, grow = 0) {
      const size = GRID - INSET * 2 + 1;
      ctx!.fillRect((i % cols) * GRID + INSET - grow, Math.floor(i / cols) * GRID + INSET - grow, size + grow * 2, size + grow * 2);
    }

    function draw() {
      ctx!.clearRect(0, 0, w, h);
      for (let level = 1; level < LEVEL_COLORS.length; level++) {
        ctx!.fillStyle = LEVEL_COLORS[level];
        for (let n = 0; n < levels.length; n++) if (levels[n] === level) fillCell(n);
      }
      for (const f of flashes) {
        ctx!.fillStyle = `rgba(${CYAN}, ${(0.55 * f.ttl) / FLASH_FRAMES})`;
        fillCell(f.i, 3);
      }
      snake.forEach((p, n) => {
        const alpha = n === 0 ? 0.7 : 0.45 * (1 - n / (snake.length + 2));
        ctx!.fillStyle = `rgba(${CYAN}, ${alpha})`;
        fillCell(idx(p));
      });
    }

    // Nothing to show while the 3D hero fills the screen.
    function heroCoversScreen() {
      const hero = document.getElementById("hero");
      return !!hero && hero.getBoundingClientRect().bottom > window.innerHeight * 0.95;
    }

    setup();
    draw();
    canvas.style.opacity = String(LAYER_OPACITY);

    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 1000 / FPS) return;
      last = now;
      if (document.hidden || heroCoversScreen()) return;
      step();
      draw();
    };
    if (!reduceMotion) raf = requestAnimationFrame(loop);

    let resizeFrame = 0;
    const onResize = () => {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => {
        setup();
        draw();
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
      {/* grid + cells share one mask so both fade out toward the edges */}
      <div className="absolute inset-0 mask-[radial-gradient(ellipse_85%_75%_at_50%_45%,black_35%,transparent_100%)]">
        <div
          className="absolute inset-0 bg-[linear-gradient(rgba(120,100,255,0.1)_1px,transparent_1px),linear-gradient(90deg,rgba(120,100,255,0.1)_1px,transparent_1px)]"
          style={{ backgroundSize: `${GRID}px ${GRID}px` }}
        />
        <canvas
          ref={canvasRef}
          className="absolute inset-0 h-full w-full opacity-0 transition-opacity duration-1000"
        />
      </div>
      {/* faint phosphor glow + CRT vignette, like a monitor behind the windows */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_50%_45%,rgba(120,70,255,0.05),transparent_70%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(4,3,14,0.6)_100%)]" />
    </div>
  );
}
