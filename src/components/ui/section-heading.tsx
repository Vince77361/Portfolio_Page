// Section header: `[02] // WORKS ──── 03 FILES`, big neon title, short intro.
export default function SectionHeading({
  index,
  code,
  count,
  title,
  id,
  children,
}: {
  index: string;
  code: string;
  count?: string;
  title: string;
  id?: string;
  children?: React.ReactNode;
}) {
  return (
    <header>
      <div className="flex items-center gap-4 font-term text-xl leading-none">
        <span className="neon-violet">[{index}]</span>
        <span className="text-ink-400">{"//"}</span>
        <span className="text-ink-100 tracking-[0.15em]">{code}</span>
        <span aria-hidden className="neon-rule flex-1" />
        {count && <span className="text-ink-400">{count}</span>}
      </div>
      <h2 id={id} className="mt-8 font-display text-[clamp(2.4rem,9vw,6.5rem)] uppercase neon-title">
        {title}
      </h2>
      {children && (
        <p className="mt-6 max-w-2xl text-base md:text-lg leading-relaxed text-ink-200">
          {children}
        </p>
      )}
    </header>
  );
}
