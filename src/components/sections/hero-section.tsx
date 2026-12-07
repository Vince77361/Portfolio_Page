"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { motion, useReducedMotion } from "framer-motion";
import { HERO, HISTORIES, TECH_STACK } from "@/lib/constants";
import NeonCity from "@/components/ui/neon-city";

// three.js is heavy, so the 3D city loads on the client after first paint.
const NeonCity3D = dynamic(() => import("@/components/ui/neon-city-3d"), {
  ssr: false,
});
import WindowFrame from "@/components/ui/window-frame";
import SectionHeading from "@/components/ui/section-heading";

const BOOT_LINES = [
  { text: "LYB BIOS v2.6 — (C) 2026 LEE YUBI", tone: "text-ink-300" },
  { text: "MEMORY TEST ............ 640K OK", tone: "text-ink-300" },
  { text: "MOUNT /web /mobile /server ... OK", tone: "text-ink-300" },
  { text: "LOADING PROFILE: LEE_YUBI.SYS", tone: "neon-cyan" },
];

const LINE_TIME = 0.42;
const BOOT_DONE = BOOT_LINES.length * LINE_TIME + 0.15;

// Types a line out character by character (VT323 is monospaced).
function BootLine({ text, tone, index }: { text: string; tone: string; index: number }) {
  const reduce = useReducedMotion();
  const steps = text.length;
  return (
    <motion.p
      className={`whitespace-pre font-term text-lg sm:text-xl leading-snug ${tone}`}
      initial={reduce ? false : { clipPath: "inset(0 100% 0 0)" }}
      animate={{ clipPath: "inset(0 0% 0 0)" }}
      transition={{
        delay: index * LINE_TIME,
        duration: LINE_TIME * 0.9,
        ease: (t: number) => Math.floor(t * steps) / steps,
      }}
    >
      <span className="text-accent-400">&gt; </span>
      {text}
    </motion.p>
  );
}

function Appear({
  delay,
  className,
  children,
}: {
  delay: number;
  className?: string;
  children: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0 }}
      animate={{ opacity: [0, 1, 0.3, 1] }}
      transition={{ delay, duration: 0.45, times: [0, 0.4, 0.6, 1] }}
    >
      {children}
    </motion.div>
  );
}

function TechTicker() {
  const items = Object.values(TECH_STACK).flat();
  const row = (
    <span className="flex shrink-0 items-center gap-6 pr-6">
      {items.map((tech) => (
        <span key={tech} className="flex items-center gap-6">
          {tech}
          <span aria-hidden className="text-accent-400">
            ✦
          </span>
        </span>
      ))}
    </span>
  );
  return (
    <div className="absolute inset-x-0 bottom-0 z-10 overflow-hidden border-y border-accent-500/40 bg-ink-950/80 py-2 font-term text-lg uppercase tracking-[0.12em] text-volt-200">
      <div className="ticker flex w-max">
        {row}
        <span aria-hidden className="flex">
          {row}
        </span>
      </div>
    </div>
  );
}

export default function HeroSection() {
  const techEntries = Object.entries(TECH_STACK) as [string, string[]][];
  // Falls back to the 2D canvas city when WebGL is unavailable.
  const [webgl, setWebgl] = useState(true);
  const onUnsupported = useCallback(() => setWebgl(false), []);

  return (
    <>
      <section id="hero" className="relative min-h-svh overflow-hidden">
        {webgl ? (
          <NeonCity3D className="absolute inset-0 h-full w-full" onUnsupported={onUnsupported} />
        ) : (
          <NeonCity className="absolute inset-0 h-full w-full" />
        )}
        {/* keeps the boot text readable over the brightest part of the scene */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(7,6,26,0.75)_0%,rgba(7,6,26,0.35)_45%,rgba(7,6,26,0)_70%)]"
        />

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 md:px-12 pt-20 md:pt-24 pb-[38svh]">
          <div className="space-y-0.5">
            {BOOT_LINES.map((line, i) => (
              <BootLine key={line.text} {...line} index={i} />
            ))}
          </div>

          <Appear delay={BOOT_DONE} className="mt-8 md:mt-10">
            <p className="font-pixel text-[10px] sm:text-xs tracking-[0.2em] text-volt-300">
              PLAYER 1 <span className="blink text-cyan-glow">READY</span>
            </p>
            <h1 className="mt-4 font-display text-[clamp(4.5rem,20vw,12rem)] leading-[0.9] neon-title">
              <span className="glitch" data-text={HERO.name}>
                {HERO.name}
              </span>
              <span className="sr-only"> — {HERO.role}</span>
            </h1>
          </Appear>

          <Appear delay={BOOT_DONE + 0.25} className="mt-6">
            <p
              aria-hidden
              className="inline-block bg-accent-500 px-2 py-0.5 font-term text-xl sm:text-2xl uppercase text-ink-950 shadow-[0_0_24px_rgba(164,61,255,0.6)]"
            >
              &gt; {HERO.role}
            </p>
          </Appear>

          <Appear delay={BOOT_DONE + 0.45} className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/#portfolio"
              className="border border-cyan-glow/70 bg-cyan-glow/10 px-4 py-2 font-term text-xl uppercase tracking-[0.1em] text-cyan-glow shadow-[0_0_18px_rgba(94,231,255,0.25)] hover:bg-cyan-glow hover:text-ink-950 transition-colors"
            >
              ▶ View Works
            </Link>
            <Link
              href="/#contact"
              className="border border-accent-400/70 px-4 py-2 font-term text-xl uppercase tracking-[0.1em] text-accent-300 hover:bg-accent-500 hover:text-ink-950 transition-colors"
            >
              ✉ Contact
            </Link>
          </Appear>
        </div>

        <TechTicker />
      </section>

      <section
        aria-labelledby="profile-title"
        className="mx-auto max-w-7xl px-4 sm:px-6 md:px-12 py-24 md:py-32"
      >
        <SectionHeading id="profile-title" index="01" code="SYSTEM" title="Profile" />

        <div className="mt-12 grid grid-cols-12 gap-5 md:gap-6">
          <WindowFrame title="about.txt" className="col-span-12 lg:col-span-7">
            <p className="font-term text-xl text-ink-400">$ cat about.txt</p>
            <p className="mt-3 text-base md:text-lg leading-relaxed text-ink-100">
              {HERO.greeting}
            </p>
          </WindowFrame>

          <WindowFrame
            title="history.log"
            meta={<span>{String(HISTORIES.length).padStart(2, "0")} ENTRY</span>}
            className="col-span-12 lg:col-span-5"
          >
            <ul className="space-y-5">
              {HISTORIES.map((h, i) => (
                <li key={h.name} className="grid grid-cols-[2.5rem_1fr] gap-x-3">
                  <span className="font-term text-xl text-accent-400">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <p className="font-display text-2xl md:text-3xl text-ink-50">{h.name}</p>
                    <p className="mt-1 font-term text-lg uppercase tracking-[0.08em] text-volt-300">
                      {h.sub}
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-ink-300">{h.description}</p>
                  </div>
                </li>
              ))}
            </ul>
          </WindowFrame>

          <WindowFrame
            title="modules.cfg"
            meta={<span>{String(techEntries.length).padStart(2, "0")} GROUPS</span>}
            className="col-span-12"
          >
            <dl className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-5">
              {techEntries.map(([category, items]) => (
                <div key={category}>
                  <dt className="font-term text-lg uppercase tracking-[0.12em] text-accent-300">
                    [{category}]
                  </dt>
                  <dd className="mt-2 flex flex-wrap gap-1.5">
                    {items.map((tech) => (
                      <span
                        key={tech}
                        className="border border-volt-500/40 bg-volt-500/10 px-2 py-0.5 font-term text-lg leading-tight text-volt-100"
                      >
                        {tech}
                      </span>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </WindowFrame>
        </div>
      </section>
    </>
  );
}
