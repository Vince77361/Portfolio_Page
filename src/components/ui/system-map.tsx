"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { SystemLink, SystemNode } from "@/lib/constants";

// Interactive circuit schematic: hover/click a node to light its connections.
export default function SystemMap({
  nodes,
  links,
}: {
  nodes: SystemNode[];
  links: SystemLink[];
}) {
  const [activeId, setActiveId] = useState(nodes[0].id);
  const active = nodes.find((n) => n.id === activeId) ?? nodes[0];
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const isLit = ([from, to]: SystemLink) => from === activeId || to === activeId;
  const litLinks = links.filter(isLit);

  return (
    <div>
      <div
        className="relative aspect-[4/5] sm:aspect-[4/3] overflow-hidden border border-accent-500/40 bg-ink-950"
        style={{
          backgroundImage:
            "linear-gradient(rgba(77,139,255,0.09) 1px, transparent 1px), linear-gradient(90deg, rgba(77,139,255,0.09) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      >
        <svg
          aria-hidden
          className="absolute inset-[8%] h-[84%] w-[84%] overflow-visible"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          {links.map((link) => {
            const [from, to] = link;
            const a = byId[from];
            const b = byId[to];
            const lit = isLit(link);
            return (
              <g key={`${from}-${to}`}>
                <line
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={lit ? "rgba(184,102,255,0.85)" : "rgba(117,112,179,0.35)"}
                  strokeWidth={lit ? 2 : 1}
                  vectorEffect="non-scaling-stroke"
                />
                {lit && (
                  <line
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke="#5ee7ff"
                    strokeWidth={1}
                    vectorEffect="non-scaling-stroke"
                    className="link-flow"
                  />
                )}
              </g>
            );
          })}
        </svg>

        <div className="absolute inset-[8%]">
          {/* Data packets travelling along the lit connections */}
          {litLinks.map(([from, to], i) => {
            const a = byId[from];
            const b = byId[to];
            return (
              <motion.span
                key={`${activeId}-${from}-${to}`}
                aria-hidden
                className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 bg-cyan-glow shadow-[0_0_8px_2px_rgba(94,231,255,0.8)] motion-reduce:hidden"
                initial={{ left: `${a.x}%`, top: `${a.y}%`, opacity: 0 }}
                animate={{
                  left: [`${a.x}%`, `${b.x}%`],
                  top: [`${a.y}%`, `${b.y}%`],
                  opacity: [0, 1, 1, 0],
                }}
                transition={{ duration: 1.3, repeat: Infinity, ease: "linear", delay: i * 0.2 }}
              />
            );
          })}

          {nodes.map((node) => {
            const isActive = node.id === activeId;
            const linked = links.some(
              ([f, t]) =>
                (f === activeId && t === node.id) || (t === activeId && f === node.id)
            );
            return (
              <button
                key={node.id}
                type="button"
                onMouseEnter={() => setActiveId(node.id)}
                onFocus={() => setActiveId(node.id)}
                onClick={() => setActiveId(node.id)}
                aria-pressed={isActive}
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${node.x}%`, top: `${node.y}%` }}
              >
                <span
                  className={`relative block whitespace-nowrap border px-2 py-1 sm:px-3 sm:py-1.5 text-left transition-colors ${
                    isActive
                      ? "border-cyan-glow bg-accent-500/30 shadow-[0_0_24px_rgba(164,61,255,0.55)]"
                      : linked
                        ? "border-accent-400/70 bg-ink-900"
                        : "border-ink-600 bg-ink-900 hover:border-accent-400/60"
                  }`}
                >
                  <span
                    className={`block text-xs sm:text-sm font-bold ${
                      isActive ? "text-ink-50" : "text-ink-200"
                    }`}
                  >
                    {node.label}
                  </span>
                  <span className="hidden sm:block mt-0.5 font-term text-sm leading-none text-volt-300">
                    {node.tech}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div
        aria-live="polite"
        className="min-h-[5.5rem] border border-t-0 border-accent-500/40 bg-ink-900/80 px-4 py-3"
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={active.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <p className="flex flex-wrap items-baseline gap-x-3 font-term text-lg leading-tight">
              <span className="neon-cyan">&gt; {active.label}</span>
              <span className="text-ink-400">:: {active.tech}</span>
            </p>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-100">{active.role}</p>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
