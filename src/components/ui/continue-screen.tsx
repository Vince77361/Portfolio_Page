"use client";

import { useEffect, useState } from "react";

// Arcade "CONTINUE?" countdown that loops 9 → 0; PRESS START goes back to the top.
export default function ContinueScreen() {
  const [count, setCount] = useState(9);

  useEffect(() => {
    const id = setInterval(() => setCount((c) => (c === 0 ? 9 : c - 1)), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="flex h-full flex-col items-center justify-center gap-6 py-10 text-center">
      <p className="font-pixel text-base sm:text-xl neon-violet">CONTINUE?</p>
      <p
        aria-hidden
        className="font-pixel text-7xl sm:text-8xl neon-title tabular-nums leading-none"
      >
        {count}
      </p>
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        className="group font-pixel text-[11px] sm:text-xs tracking-[0.15em] text-cyan-glow hover:text-ink-50 transition-colors"
      >
        <span className="blink group-hover:[animation:none]">▶</span> PRESS START
      </button>
    </div>
  );
}
