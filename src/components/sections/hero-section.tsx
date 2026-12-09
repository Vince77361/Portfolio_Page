"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import dynamic from "next/dynamic";
import { animate, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform } from "framer-motion";
import { HERO, HISTORIES, TECH_STACK } from "@/lib/constants";
import DotGrid from "@/components/ui/dot-grid";
import WindowFrame from "@/components/ui/window-frame";
import SectionHeading from "@/components/ui/section-heading";

// three.js is heavy, so the 3D desk loads on the client after first paint.
const DevDesk3D = dynamic(() => import("@/components/ui/dev-desk-3d"), {
  ssr: false,
});

// The hero opens on the monitor. One click flies the camera into its screen
// (zoom 0 → 1), and the profile takes over from there.
const DIVE_SECONDS = 1.7;
const FADE_START = 0.66; // the profile starts to show through the screen
const REVEAL_AT = 0.84; // the profile's own entrance starts

// Stays true while the page is loaded, so coming back from another route
// lands on the profile instead of asking for the click again.
let enteredBefore = false;

const PROMPT = "lee@lyb-os:~$ whoami";

// Types the prompt out character by character (VT323 is monospaced).
function PromptLine({ show }: { show: boolean }) {
  const reduce = useReducedMotion();
  const steps = PROMPT.length;
  return (
    <motion.p
      className="whitespace-pre font-term text-lg sm:text-xl leading-snug text-ink-300"
      initial={reduce ? false : { clipPath: "inset(0 100% 0 0)" }}
      animate={{ clipPath: show ? "inset(0 0% 0 0)" : "inset(0 100% 0 0)" }}
      transition={{ duration: 0.5, ease: (t: number) => Math.floor(t * steps) / steps }}
    >
      <span className="text-accent-300">lee@lyb-os</span>
      <span className="text-ink-500">:</span>
      <span className="text-cyan-glow">~</span>
      <span className="text-ink-500">$ </span>
      whoami
    </motion.p>
  );
}

function Appear({
  show,
  delay,
  className,
  children,
}: {
  show: boolean;
  delay: number;
  className?: string;
  children: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0 }}
      animate={show ? { opacity: [0, 1, 0.3, 1] } : { opacity: 0 }}
      transition={{ delay: show ? delay : 0, duration: 0.45, times: [0, 0.4, 0.6, 1] }}
    >
      {children}
    </motion.div>
  );
}

// Viewfinder corners for a `relative` parent.
function Brackets({ size = "h-3 w-3" }: { size?: string }) {
  const corner = `pointer-events-none absolute ${size} border-cyan-glow/60`;
  return (
    <span aria-hidden>
      <span className={`${corner} left-0 top-0 border-l border-t`} />
      <span className={`${corner} right-0 top-0 border-r border-t`} />
      <span className={`${corner} bottom-0 left-0 border-b border-l`} />
      <span className={`${corner} bottom-0 right-0 border-b border-r`} />
    </span>
  );
}

// The profile as the file the terminal would print.
function ProfileCode() {
  const key = "text-ink-100";
  const str = "text-[#ffc27a]";
  const stack = ["TS", "Go", "Python", "Dart"];
  return (
    <div className="relative bg-[#05040f]/70 px-5 py-4 sm:px-6 sm:py-5">
      <Brackets />
      <p className="font-term text-base uppercase tracking-[0.14em] text-ink-500">{"// profile.ts"}</p>
      <pre aria-hidden className="mt-3 font-term text-base leading-snug text-ink-500 sm:text-xl">
        <span className="text-accent-300">const</span> <span className={key}>developer</span> = {"{"}
        {"\n  "}
        <span className={key}>name</span>: <span className={str}>&quot;{HERO.name}&quot;</span>,{"\n  "}
        <span className={key}>role</span>: <span className={str}>&quot;{HERO.role}&quot;</span>,{"\n  "}
        <span className={key}>stack</span>: [
        {stack.map((item, i) => (
          <span key={item}>
            <span className={str}>&quot;{item}&quot;</span>
            {i < stack.length - 1 ? ", " : ""}
          </span>
        ))}
        ],{"\n  "}
        <span className={key}>status</span>: <span className={str}>&quot;available&quot;</span>,{"\n"}
        {"};"}
      </pre>
    </div>
  );
}

function TechTicker() {
  const items = Object.values(TECH_STACK).flat();
  const row = (
    <span className="flex shrink-0 items-center gap-6 pr-6">
      {items.map((tech) => (
        <span key={tech} className="flex items-center gap-6">
          {tech}
          <span aria-hidden className="text-accent-700">
            ✦
          </span>
        </span>
      ))}
    </span>
  );
  return (
    <div className="absolute inset-x-0 bottom-0 z-10 overflow-hidden border-t border-accent-500/20 bg-[#05040f]/60 py-2 font-term text-lg uppercase tracking-[0.12em] text-ink-400 backdrop-blur-sm">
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
  const reduce = useReducedMotion();
  const [webgl, setWebgl] = useState(true);
  const [entered, setEntered] = useState(() => enteredBefore);
  const [revealed, setRevealed] = useState(false);
  const onUnsupported = useCallback(() => setWebgl(false), []);

  // Without motion or WebGL, or once inside, the hero is just the profile.
  const flat = Boolean(reduce) || !webgl || entered;
  const show = revealed || flat;

  const zoom = useMotionValue(0);
  const insideOpacity = useTransform(zoom, [FADE_START, 1], [0, 1]);
  const insideScale = useTransform(zoom, [FADE_START, 1], [0.94, 1]);
  useMotionValueEvent(zoom, "change", (value) => {
    if (value > REVEAL_AT) setRevealed(true);
  });

  // Until the visitor has entered, the monitor is the whole page: scrolling is
  // locked. A jump that moves the page anyway (a nav link, a restored scroll
  // position) counts as entering.
  useEffect(() => {
    if (flat) return;
    const targets = [document.documentElement, document.body];
    for (const el of targets) el.style.overflow = "hidden";
    document.documentElement.style.scrollbarGutter = "stable";
    const enterIfMoved = () => {
      if (window.scrollY < 4) return;
      enteredBefore = true;
      setEntered(true);
    };
    window.addEventListener("scroll", enterIfMoved, { passive: true });
    const raf = requestAnimationFrame(enterIfMoved);
    return () => {
      for (const el of targets) el.style.overflow = "";
      document.documentElement.style.scrollbarGutter = "";
      window.removeEventListener("scroll", enterIfMoved);
      cancelAnimationFrame(raf);
    };
  }, [flat]);

  const enter = () => {
    if (zoom.get() > 0) return;
    animate(zoom, 1, { duration: DIVE_SECONDS, ease: [0.6, 0, 0.3, 1] }).then(() => {
      enteredBefore = true;
      setEntered(true);
    });
  };

  return (
    <>
      <section id="hero" className="relative h-svh overflow-hidden bg-[#030209]">
        {!flat && (
          <>
            <DevDesk3D className="absolute inset-0 h-full w-full" zoom={zoom} onUnsupported={onUnsupported} />
            <button
              type="button"
              onClick={enter}
              aria-label="화면 속으로 들어가 프로필 보기"
              className="absolute inset-0 z-10 cursor-pointer touch-none -outline-offset-8"
            />
          </>
        )}

        {/* inside the screen: the profile over a dot grid */}
        <motion.div
          className="absolute inset-0 bg-[#05040f]"
          style={flat ? undefined : { opacity: insideOpacity, scale: insideScale, pointerEvents: "none" }}
          inert={!flat}
        >
          <DotGrid
            active={show}
            className="absolute inset-0 [mask-image:radial-gradient(115%_95%_at_55%_45%,#000_30%,transparent_100%)]"
          />
          <div className="pointer-events-none absolute inset-x-4 bottom-16 top-20 sm:inset-x-6 md:inset-x-8">
            <Brackets size="h-4 w-4" />
          </div>

          <div className="relative z-10 mx-auto grid h-full max-w-7xl grid-cols-12 content-center items-end gap-x-6 gap-y-10 px-8 pb-20 pt-24 sm:px-10 md:px-16">
            <div className="col-span-12 lg:col-span-7">
              <PromptLine show={show} />

              <Appear show={show} delay={0.45} className="mt-6 md:mt-8">
                <h1 className="font-display text-[clamp(4.5rem,20vw,12rem)] leading-[1.1] neon-title">
                  <span className="glitch" data-text={HERO.name}>
                    {HERO.name}
                  </span>
                  <span className="sr-only"> — {HERO.role}</span>
                </h1>
              </Appear>

              <Appear show={show} delay={0.7} className="mt-6">
                <p
                  aria-hidden
                  className="inline-block bg-accent-500 px-2 py-0.5 font-term text-xl sm:text-2xl uppercase text-ink-950 shadow-[0_0_24px_rgba(164,61,255,0.6)]"
                >
                  &gt; {HERO.role}
                </p>
              </Appear>

              <Appear show={show} delay={0.9} className="mt-8 flex flex-wrap gap-3">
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
                  Contact
                </Link>
              </Appear>
            </div>

            <Appear
              show={show}
              delay={1.1}
              className="col-span-12 lg:col-span-5 lg:pb-2 max-lg:[@media(max-height:760px)]:hidden"
            >
              <ProfileCode />
            </Appear>
          </div>

          <TechTicker />
        </motion.div>
      </section>

      <section
        aria-labelledby="profile-title"
        className="mx-auto max-w-7xl px-4 sm:px-6 md:px-12 py-24 md:py-32"
      >
        <SectionHeading id="profile-title" index="01" title="Profile" />

        <div className="mt-12 grid grid-cols-12 gap-5 md:gap-6">
          <div className="col-span-12 flex flex-col gap-5 md:gap-6 lg:col-span-5">
            <WindowFrame title="About">
              <p className="text-base md:text-lg leading-relaxed text-ink-100">
                {HERO.greeting}
              </p>
            </WindowFrame>

            <WindowFrame title="Education">
              <ul className="space-y-5">
                {HISTORIES.map((h) => (
                  <li key={h.name}>
                    <p className="font-display text-2xl md:text-3xl text-ink-50">{h.name}</p>
                    <p className="mt-1 font-term text-lg uppercase tracking-[0.08em] text-volt-300">
                      {h.sub}
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-ink-300">{h.description}</p>
                  </li>
                ))}
              </ul>
            </WindowFrame>
          </div>

          <WindowFrame
            title="Tech Stack"
            className="col-span-12 self-start lg:col-span-7"
            bodyClassName="p-0"
          >
            <Image
              src="/readme/inventory.svg"
              width={800}
              height={662}
              unoptimized
              alt="Tech stack inventory. LANG: TypeScript, JavaScript, Go, Python, Dart, Swift. FRONT: React, Next.js, Tailwind CSS, Flutter, Tauri. BACK: Node.js, NestJS, Express, FastAPI, Fiber, Prisma, PostgreSQL, SQLite, Supabase. TOOLS: Git, GitHub, Vercel, Figma."
              className="block h-auto w-full"
            />
          </WindowFrame>
        </div>
      </section>
    </>
  );
}
