// Section header: `02 ──── 3 PROJECTS`, big neon title, short intro.
export default function SectionHeading({
  index,
  count,
  title,
  id,
  children,
}: {
  index: string;
  count?: string;
  title: string;
  id?: string;
  children?: React.ReactNode;
}) {
  return (
    <header>
      <div className="flex items-center gap-4 font-term text-xl leading-none">
        <span className="neon-violet">{index}</span>
        <span aria-hidden className="neon-rule flex-1" />
        {count && <span className="text-ink-300">{count}</span>}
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
