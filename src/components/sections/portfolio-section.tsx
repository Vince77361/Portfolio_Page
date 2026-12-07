"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { PORTFOLIO, type PortfolioProject } from "@/lib/constants";
import ImageContainer from "@/components/image-container";
import SectionHeading from "@/components/ui/section-heading";

function RomCard({ project, index }: { project: PortfolioProject; index: number }) {
  const reduce = useReducedMotion();
  const no = String(index + 1).padStart(2, "0");

  return (
    <motion.li
      initial={reduce ? false : { opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-10%" }}
      transition={{ delay: index * 0.12, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
    >
      <Link
        href={`/portfolio/${project.slug}`}
        className="group win flex h-full flex-col transition-shadow hover:shadow-[0_0_0_1px_rgba(94,231,255,0.7),0_0_36px_rgba(94,231,255,0.25)]"
      >
        {/* Monitor bezel */}
        <div className="border-b border-accent-500/40 bg-ink-900 p-3">
          <ImageContainer
            src={project.image}
            alt={`${project.title} 화면`}
            className="aspect-[16/10] border border-ink-700"
          />
          <div className="mt-2.5 flex items-center justify-between font-term text-lg leading-none text-ink-400">
            <span>
              ROM-{no} <span className="text-ink-600">|</span> {project.date}
            </span>
            <span className="flex items-center gap-1.5">
              <span
                aria-hidden
                className="h-1.5 w-1.5 bg-cyan-glow shadow-[0_0_6px_rgba(94,231,255,0.9)]"
              />
              PWR
            </span>
          </div>
        </div>

        {/* Label */}
        <div className="flex flex-1 flex-col p-5">
          <h3 className="font-display text-4xl md:text-5xl uppercase text-ink-50 group-hover:neon-title">
            {project.title}
          </h3>
          <p className="mt-2 text-base font-medium text-accent-300">{project.subTitle}</p>
          <ul className="mt-4 flex flex-wrap gap-1.5">
            {project.stack.map((tech) => (
              <li
                key={tech}
                className="border border-volt-500/40 px-1.5 font-term text-base leading-snug text-volt-200"
              >
                {tech}
              </li>
            ))}
          </ul>
          <span className="mt-auto pt-6 font-term text-xl uppercase tracking-[0.12em] text-cyan-glow">
            <span className="group-hover:blink">▶</span> Load ROM
          </span>
        </div>
      </Link>
    </motion.li>
  );
}

export default function PortfolioSection() {
  return (
    <section
      id="portfolio"
      className="mx-auto max-w-7xl scroll-mt-12 px-4 sm:px-6 md:px-12 py-24 md:py-32"
    >
      <SectionHeading
        index="02"
        code="WORKS"
        count={`${String(PORTFOLIO.length).padStart(2, "0")} ROMS`}
        title="Main Projects"
      >
        참여했거나 직접 개발한 프로젝트들입니다. 카드를 눌러 시스템 구성과 상세 내용을
        확인해 보세요.
      </SectionHeading>

      <ul className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {PORTFOLIO.map((project, i) => (
          <RomCard key={project.slug} project={project} index={i} />
        ))}
      </ul>
    </section>
  );
}
