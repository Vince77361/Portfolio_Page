"use client";

import { motion, useReducedMotion } from "framer-motion";
import { AWARDS } from "@/lib/constants";
import WindowFrame from "@/components/ui/window-frame";
import SectionHeading from "@/components/ui/section-heading";

// Rotating neon tones for the rank numbers, arcade-board style.
const RANK_TONES = ["neon-cyan", "neon-violet", "neon-blue"];

export default function AwardsSection() {
  const reduce = useReducedMotion();

  return (
    <section
      id="awards"
      className="mx-auto max-w-7xl scroll-mt-12 px-4 sm:px-6 md:px-12 py-24 md:py-32"
    >
      <SectionHeading
        index="04"
        code="SCORES"
        count={`${String(AWARDS.length).padStart(2, "0")} ENTRIES`}
        title="Awards"
      >
        대회와 해커톤에서 남긴 기록입니다.
      </SectionHeading>

      <WindowFrame title="hiscore.dat" className="mt-12" bodyClassName="px-4 py-10 sm:px-8 md:px-12 md:py-14">
        <div className="text-center">
          <p className="font-pixel text-xl sm:text-3xl md:text-4xl leading-tight neon-violet">
            HIGH SCORES
          </p>
          <p className="mt-4 font-pixel text-[10px] sm:text-xs tracking-[0.2em] text-volt-300">
            — HALL OF FAME —
          </p>
        </div>

        <div
          aria-hidden
          className="mt-10 hidden md:grid grid-cols-[4rem_10rem_1fr_6rem] gap-x-6 border-b border-accent-500/40 pb-3 font-pixel text-[10px] tracking-[0.15em] text-ink-400"
        >
          <span>NO.</span>
          <span>RESULT</span>
          <span>TITLE</span>
          <span className="text-right">DATE</span>
        </div>

        <ol className="mt-4 md:mt-0">
          {AWARDS.map((award, i) => (
            <motion.li
              key={award.title}
              initial={reduce ? false : { opacity: 0 }}
              whileInView={{ opacity: [0, 1, 0.3, 1] }}
              viewport={{ once: true, margin: "-8%" }}
              transition={{ delay: i * 0.18, duration: 0.4, times: [0, 0.4, 0.6, 1] }}
              className="group grid grid-cols-[3rem_1fr] md:grid-cols-[4rem_10rem_1fr_6rem] gap-x-4 md:gap-x-6 gap-y-2 border-b border-ink-800 py-6 hover:bg-accent-500/[0.07] transition-colors"
            >
              <span
                className={`row-span-3 md:row-span-1 font-pixel text-xl md:text-2xl leading-none ${
                  RANK_TONES[i % RANK_TONES.length]
                }`}
              >
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="self-start">
                <span className="inline-block border border-cyan-glow/60 bg-cyan-glow/10 px-2 py-0.5 font-term text-lg leading-tight text-cyan-glow">
                  {award.prize}
                </span>
              </span>
              <div>
                <h3 className="font-display text-xl md:text-2xl leading-snug text-ink-50 group-hover:neon-title">
                  {award.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-300">{award.description}</p>
              </div>
              <span className="font-term text-xl text-ink-400 md:text-right">{award.date}</span>
            </motion.li>
          ))}
        </ol>

        <p className="mt-10 text-center font-pixel text-[10px] tracking-[0.2em] text-ink-400">
          1UP <span className="text-ink-50">LEE YUBI</span> — <span className="blink">KEEP PLAYING</span>
        </p>
      </WindowFrame>
    </section>
  );
}
