"use client";

import { useEffect, useRef } from "react";
import type { MotionValue } from "framer-motion";
import { createDeskScene, type DeskHandle } from "@/lib/dev-desk/scene";

// Canvas host for the 3D desk (the scene itself lives in lib/dev-desk).
// Runs the render loop, pauses off-screen, plays the full boot once per visit,
// and feeds the click-driven zoom to the camera.

const BOOTED_KEY = "lyb-os-booted";

export default function DevDesk3D({
  className = "",
  zoom,
  onUnsupported,
}: {
  className?: string;
  /** 0 → 1: the desk view to the inside of the screen. At 1 the page covers the canvas. */
  zoom: MotionValue<number>;
  onUnsupported: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const css = getComputedStyle(document.body);
    const terminalFont = css.getPropertyValue("--font-vt323").trim();
    const arcadeFont = css.getPropertyValue("--font-press-start").trim();
    let seen = false;
    try {
      seen = sessionStorage.getItem(BOOTED_KEY) === "1";
    } catch {}

    let created: DeskHandle | undefined;
    try {
      created = createDeskScene(canvas, {
        mobile: window.matchMedia("(max-width: 767px)").matches,
        intro: seen ? "short" : "full",
        fonts: {
          terminal: [terminalFont, "monospace"].filter(Boolean).join(", "),
          arcade: [arcadeFont, terminalFont, "monospace"].filter(Boolean).join(", "),
        },
        onBooted: () => {
          try {
            sessionStorage.setItem(BOOTED_KEY, "1");
          } catch {}
        },
      });
      created.resize(canvas.clientWidth, canvas.clientHeight);
      created.setZoom(zoom.get());
      created.render(0, 0);
    } catch {
      created?.dispose();
      onUnsupported();
      return;
    }
    const handle = created;

    let disposed = false;
    let raf = 0;
    let visible = true;
    const start = performance.now();
    let last = start;
    canvas.style.opacity = "1";

    const draw = (now: number, dt: number) => {
      const z = zoom.get();
      if (z > 0) handle.skip(); // entering mid-boot cuts straight to the start screen
      handle.setZoom(z);
      handle.render((now - start) / 1000, dt);
    };
    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      // fully zoomed in, the page covers the canvas: nothing to draw
      if (zoom.get() < 1) draw(now, dt);
      raf = requestAnimationFrame(loop);
    };
    const play = () => {
      if (!visible || raf) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };
    const pause = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const still = () => {
      if (!raf) draw(performance.now(), 0);
    };
    play();

    // Redraw the terminal once its fonts have really loaded.
    Promise.all([
      document.fonts.load(`46px ${terminalFont || "monospace"}`, "READY"),
      document.fonts.load(`56px ${arcadeFont || "monospace"}`, "ENTER"),
    ])
      .then(() => {
        if (disposed) return;
        handle.refreshFonts();
        still();
      })
      .catch(() => {});

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) play();
      else pause();
    });
    io.observe(canvas);

    const ro = new ResizeObserver(() => {
      handle.resize(canvas.clientWidth, canvas.clientHeight);
      still();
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
  }, [zoom, onUnsupported]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={`block opacity-0 transition-opacity duration-700 ${className}`}
    />
  );
}
