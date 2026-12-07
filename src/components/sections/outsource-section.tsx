"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { OUTSOURCE, type OutsourceProject } from "@/lib/constants";
import SystemMap from "@/components/ui/system-map";
import WindowFrame from "@/components/ui/window-frame";
import SectionHeading from "@/components/ui/section-heading";

const isActiveJob = (p: OutsourceProject) => p.period.includes("진행");

function JobPanel({ project }: { project: OutsourceProject }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 0.4, 1] }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35, times: [0, 0.4, 0.6, 1] }}
    >
      <WindowFrame
        title={`${project.id}.job`}
        meta={
          <span className={isActiveJob(project) ? "neon-cyan" : "text-ink-400"}>
            {isActiveJob(project) ? "● RUNNING" : "■ DONE"}
          </span>
        }
        bodyClassName="p-5 md:p-7"
      >
        <h3 className="font-display text-4xl md:text-6xl uppercase neon-title">
          {project.title}
        </h3>
        <p className="mt-3 text-lg md:text-xl font-semibold text-volt-200">{project.subTitle}</p>

        <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5">
          {[
            ["CLIENT", project.client],
            ["PERIOD", project.period],
            ["ROLE", project.myRole],
          ].map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="font-term text-lg uppercase tracking-[0.1em] text-accent-300">{k}</dt>
              <dd className="text-sm md:text-base text-ink-100 self-center">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-8 grid grid-cols-12 gap-x-6 gap-y-8">
          <div className="col-span-12 xl:col-span-5">
            <p className="text-ink-200 leading-relaxed">{project.description}</p>
            <ul className="mt-5 space-y-2">
              {project.highlights.map((h) => (
                <li key={h} className="flex gap-2 text-sm text-ink-100">
                  <span aria-hidden className="font-term text-lg leading-5 text-cyan-glow">
                    [+]
                  </span>
                  {h}
                </li>
              ))}
            </ul>
            <ul className="mt-6 flex flex-wrap gap-1.5">
              {project.stack.map((tech) => (
                <li
                  key={tech}
                  className="border border-volt-500/40 bg-volt-500/10 px-2 font-term text-base leading-snug text-volt-100"
                >
                  {tech}
                </li>
              ))}
            </ul>
          </div>
          <div className="col-span-12 xl:col-span-7">
            <p className="mb-2 font-term text-lg text-ink-400">
              SCHEMATIC — 노드를 눌러 각 부분의 역할을 확인하세요
            </p>
            <SystemMap nodes={project.nodes} links={project.links} />
          </div>
        </div>
      </WindowFrame>
    </motion.div>
  );
}

export default function OutsourceSection() {
  const [index, setIndex] = useState(0);
  const project = OUTSOURCE[index];

  function onTabKey(e: React.KeyboardEvent) {
    const keys = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    const dir = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1;
    const next = (index + dir + OUTSOURCE.length) % OUTSOURCE.length;
    setIndex(next);
    document.getElementById(`outsource-tab-${OUTSOURCE[next].id}`)?.focus();
  }

  return (
    <section
      id="outsource"
      className="mx-auto max-w-7xl scroll-mt-12 px-4 sm:px-6 md:px-12 py-24 md:py-32"
    >
      <SectionHeading
        index="03"
        code="CLIENT JOBS"
        count={`${String(OUTSOURCE.length).padStart(2, "0")} JOBS`}
        title="Outsource"
      >
        외부 의뢰를 받아 기획부터 개발, 배포 준비까지 맡은 프로젝트들입니다.
        모바일·서버·데스크탑을 아우르는 실제 운영 시스템을 만들었습니다.
      </SectionHeading>

      <div className="mt-12 grid grid-cols-12 gap-6">
        {/* Job directory — entries double as tabs */}
        <div className="col-span-12 lg:col-span-3">
          <p className="mb-3 font-term text-lg text-ink-400">C:\JOBS&gt; dir</p>
          <div
            role="tablist"
            aria-label="외주 프로젝트"
            aria-orientation="vertical"
            onKeyDown={onTabKey}
            className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0"
          >
            {OUTSOURCE.map((p, i) => {
              const selected = i === index;
              return (
                <button
                  key={p.id}
                  id={`outsource-tab-${p.id}`}
                  role="tab"
                  aria-selected={selected}
                  aria-controls="outsource-panel"
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setIndex(i)}
                  className={`shrink-0 border px-3 py-2 text-left transition-colors ${
                    selected
                      ? "border-cyan-glow/70 bg-accent-500/25 shadow-[0_0_20px_rgba(164,61,255,0.35)]"
                      : "border-ink-700 bg-ink-900/70 hover:border-accent-400/60"
                  }`}
                >
                  <span className="flex items-center gap-2 font-term text-xl uppercase leading-tight text-ink-50">
                    <span aria-hidden className={selected ? "text-cyan-glow" : "text-ink-600"}>
                      {selected ? "▶" : "▷"}
                    </span>
                    {p.id}.job
                  </span>
                  <span className="mt-0.5 block font-term text-base leading-tight text-ink-400">
                    {p.period}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          id="outsource-panel"
          role="tabpanel"
          aria-labelledby={`outsource-tab-${project.id}`}
          className="col-span-12 lg:col-span-9"
        >
          <AnimatePresence mode="wait">
            <JobPanel key={project.id} project={project} />
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
