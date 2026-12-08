"use client";

import { useEffect, useRef } from "react";
import { createScene, type SceneHandle } from "@/lib/neon-city/scene";

// Canvas host for the 3D neon city (the scene itself lives in lib/neon-city).
// Handles the render loop, pausing off-screen, resizing and pointer parallax.

export default function NeonCity3D({
  className = "",
  onUnsupported,
}: {
  className?: string;
  onUnsupported?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Signs are drawn with the site's own pixel fonts.
    const css = getComputedStyle(document.body);
    const fonts = {
      latin: css.getPropertyValue("--font-pixelify").trim() || "sans-serif",
      hangul: css.getPropertyValue("--font-galmuri").trim() || "sans-serif",
    };

    // Build the scene and draw the first frame together: if either throws,
    // fall back to the 2D city instead of leaving an invisible canvas.
    let handle: SceneHandle;
    try {
      handle = createScene(canvas, window.matchMedia("(max-width: 767px)").matches, fonts);
    } catch {
      onUnsupported?.();
      return;
    }
    try {
      handle.resize(canvas.clientWidth, canvas.clientHeight);
      handle.render(0, 0);
    } catch {
      handle.dispose();
      onUnsupported?.();
      return;
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let disposed = false;
    let raf = 0;
    let visible = true;
    let last = performance.now();
    const start = last;

    const resize = () => handle.resize(canvas.clientWidth, canvas.clientHeight);
    canvas.style.opacity = "1"; // fade in once the first frame exists

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      handle.render((now - start) / 1000, dt);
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
    play();

    // Redraw the signs once the fonts have really loaded.
    Promise.all([
      document.fonts.load(`700 64px ${fonts.latin}`, "LYB"),
      document.fonts.load(`700 64px ${fonts.hangul}`, "이유비"),
    ])
      .then(() => {
        if (disposed) return;
        handle.refreshSigns();
        if (!raf) handle.render(0, 0);
      })
      .catch(() => {});

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) play();
      else pause();
    });
    io.observe(canvas);

    const ro = new ResizeObserver(() => {
      resize();
      if (!raf) handle.render(0, 0);
    });
    ro.observe(canvas);

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      handle.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    return () => {
      disposed = true;
      pause();
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", onPointer);
      handle.dispose();
    };
  }, [onUnsupported]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={`block opacity-0 transition-opacity duration-[1200ms] ${className}`}
    />
  );
}
