"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const NAV_ITEMS = [
  { label: "Home", id: "hero" },
  { label: "Projects", id: "portfolio" },
  { label: "Outsource", id: "outsource" },
  { label: "Awards", id: "awards" },
  { label: "Contact", id: "contact" },
];

const clockFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Seoul",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

// Rendered after mount only, so server and client markup match.
function useSeoulClock() {
  const [time, setTime] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => setTime(clockFormat.format(new Date()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return time;
}

function useActiveSection() {
  const [activeId, setActiveId] = useState<string | null>(null);
  useEffect(() => {
    const onScroll = () => {
      // Stays null on pages without these sections (e.g. project detail).
      let current: string | null = null;
      for (const item of NAV_ITEMS) {
        const el = document.getElementById(item.id);
        if (el && el.getBoundingClientRect().top <= window.innerHeight * 0.4) {
          current = item.id;
        }
      }
      setActiveId(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return activeId;
}

export default function Header() {
  const time = useSeoulClock();
  const activeId = useActiveSection();

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-accent-500/40 bg-ink-950/85 backdrop-blur-md shadow-[0_0_24px_rgba(164,61,255,0.2)]">
      <div className="mx-auto flex h-11 max-w-7xl items-center justify-between gap-3 px-3 sm:px-6 md:h-12 md:px-12 font-term text-lg leading-none">
        <Link href="/#hero" className="group flex shrink-0 items-center gap-2">
          <span aria-hidden className="neon-violet">
            ◢
          </span>
          <span className="text-ink-50 tracking-[0.12em] group-hover:text-cyan-glow transition-colors">
            <span className="hidden sm:inline">LEE YUBI</span>
          </span>
        </Link>

        <nav aria-label="섹션 이동" className="flex min-w-0 items-center">
          {NAV_ITEMS.map((item) => {
            const active = item.id === activeId;
            return (
              <Link
                key={item.id}
                href={`/#${item.id}`}
                aria-current={active ? "location" : undefined}
                className={`px-1 py-1 sm:px-2.5 text-base sm:text-lg uppercase tracking-normal sm:tracking-[0.08em] transition-colors ${
                  active
                    ? "bg-accent-500/25 text-ink-50 shadow-[inset_0_0_0_1px_rgba(184,102,255,0.6)]"
                    : "text-ink-400 hover:text-cyan-glow"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden shrink-0 items-center sm:flex">
          <span className="text-ink-400">
            SEOUL <span className="neon-blue tabular-nums">{time ?? "--:--:--"}</span>
          </span>
        </div>
      </div>
    </header>
  );
}
