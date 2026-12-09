"use client";

import { useEffect, useRef } from "react";

// A quiet grid of pixel dots. Near the mouse, dots leave the grid and circle
// their home position, each on its own tilted orbit, then settle back.

const SPACING = 30; // px between dots
const REACH = 150; // px around the pointer that reacts
const ORBIT = 15; // px orbit radius at the pointer
const SPEED = 1.6; // radians per second
const REST = "138, 133, 200"; // ink-400
const LIT = "94, 231, 255"; // cyan-glow

export default function DotGrid({ active, className = "" }: { active: boolean; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const interactive =
      active &&
      window.matchMedia("(pointer: fine)").matches &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let w = 0;
    let h = 0;
    let count = 0;
    let home = new Float32Array(0); // x, y
    let orbit = new Float32Array(0); // tilt, turn, phase
    let pull = new Float32Array(0); // 0 at rest → 1 under the pointer
    const pointer = { x: 0, y: 0, inside: false };
    let raf = 0;

    const build = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cols = Math.floor(w / SPACING) + 1;
      const rows = Math.floor(h / SPACING) + 1;
      const x0 = (w - (cols - 1) * SPACING) / 2;
      const y0 = (h - (rows - 1) * SPACING) / 2;
      count = cols * rows;
      home = new Float32Array(count * 2);
      orbit = new Float32Array(count * 3);
      pull = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        home[i * 2] = x0 + (i % cols) * SPACING;
        home[i * 2 + 1] = y0 + Math.floor(i / cols) * SPACING;
        orbit.set([Math.random() * Math.PI, Math.random() * Math.PI * 2, Math.random() * Math.PI * 2], i * 3);
      }
    };

    /** Draws one frame; returns whether any dot is still away from home. */
    const draw = (time: number) => {
      ctx.clearRect(0, 0, w, h);
      let moving = false;
      ctx.fillStyle = `rgba(${REST}, 0.26)`;
      for (let i = 0; i < count; i++) {
        const x = home[i * 2];
        const y = home[i * 2 + 1];
        const near = pointer.inside ? Math.max(0, 1 - Math.hypot(x - pointer.x, y - pointer.y) / REACH) : 0;
        const target = near * near;
        pull[i] += (target - pull[i]) * (target > pull[i] ? 0.2 : 0.05);
        if (pull[i] < 0.004) ctx.fillRect(x - 1, y - 1, 2, 2);
        else moving = true;
      }
      if (!moving) return false;
      for (let i = 0; i < count; i++) {
        const p = pull[i];
        if (p < 0.004) continue;
        // a circle on a tilted plane, turned around the view axis
        const angle = time * SPEED + orbit[i * 3 + 2];
        const a = Math.cos(angle);
        const b = Math.sin(angle) * Math.cos(orbit[i * 3]);
        const depth = Math.sin(angle) * Math.sin(orbit[i * 3]);
        const turn = orbit[i * 3 + 1];
        const x = home[i * 2] + (a * Math.cos(turn) - b * Math.sin(turn)) * ORBIT * p;
        const y = home[i * 2 + 1] + (a * Math.sin(turn) + b * Math.cos(turn)) * ORBIT * p;
        const size = 2 + p * (2 + depth * 1.5);
        ctx.fillStyle = `rgba(${LIT}, ${0.26 + p * (0.6 + depth * 0.14)})`;
        ctx.fillRect(x - size / 2, y - size / 2, size, size);
      }
      return true;
    };

    const loop = (now: number) => {
      raf = draw(now / 1000) || pointer.inside ? requestAnimationFrame(loop) : 0;
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(loop);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.inside = pointer.x >= 0 && pointer.y >= 0 && pointer.x <= rect.width && pointer.y <= rect.height;
      wake();
    };
    const onLeave = () => {
      pointer.inside = false;
    };

    build();
    draw(0);
    const ro = new ResizeObserver(() => {
      build();
      draw(0);
    });
    ro.observe(canvas);
    if (interactive) {
      window.addEventListener("pointermove", onMove, { passive: true });
      document.addEventListener("pointerleave", onLeave);
    }

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, [active]);

  return <canvas ref={canvasRef} aria-hidden className={`block h-full w-full ${className}`} />;
}
