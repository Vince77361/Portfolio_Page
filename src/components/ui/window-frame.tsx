// Panel with a slim title bar (label on the left, optional meta on the right).
export default function WindowFrame({
  title,
  meta,
  className = "",
  bodyClassName = "p-5 md:p-6",
  children,
}: {
  title: string;
  meta?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`win ${className}`}>
      <div className="win-bar flex items-center justify-between gap-3 px-4 py-2">
        <span className="flex min-w-0 items-center gap-2.5 font-term text-lg uppercase leading-none tracking-[0.1em] text-ink-200">
          <span aria-hidden className="size-1.5 shrink-0 bg-cyan-glow shadow-[0_0_8px_rgba(94,231,255,0.8)]" />
          <span className="truncate">{title}</span>
        </span>
        {meta && <span className="shrink-0 font-term text-lg leading-none text-ink-400">{meta}</span>}
      </div>
      <div className={bodyClassName}>{children}</div>
    </div>
  );
}
