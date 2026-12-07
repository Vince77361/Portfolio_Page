// Retro OS window: a title bar with a file name and fake controls, then content.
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
      <div className="win-bar flex items-center justify-between gap-3 px-3 py-1.5">
        <span className="flex min-w-0 items-center gap-2 font-term text-lg leading-none text-ink-100">
          <span aria-hidden className="text-accent-300">
            ◆
          </span>
          <span className="truncate">{title}</span>
        </span>
        <span className="flex shrink-0 items-center gap-3 font-term text-lg leading-none text-ink-400">
          {meta}
          <span aria-hidden className="hidden sm:inline tracking-[0.3em]">
            _ □ ×
          </span>
        </span>
      </div>
      <div className={bodyClassName}>{children}</div>
    </div>
  );
}
