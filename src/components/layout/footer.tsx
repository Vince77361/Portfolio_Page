import { FOOTER_ITEM, HERO } from "@/lib/constants";
import WindowFrame from "@/components/ui/window-frame";
import ContinueScreen from "@/components/ui/continue-screen";

const ICONS: Record<string, React.ReactNode> = {
  email: (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect width="20" height="16" x="2" y="4" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </svg>
  ),
  instagram: (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  ),
  discord: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  ),
  github: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  ),
};

export default function Footer() {
  const contacts = Object.entries(FOOTER_ITEM) as [
    keyof typeof FOOTER_ITEM,
    { name: string; href: string }
  ][];

  return (
    <footer
      id="contact"
      className="relative scroll-mt-12 border-t border-accent-500/40 bg-ink-950/90 shadow-[0_-1px_28px_rgba(164,61,255,0.22)]"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 md:px-12 pt-20 pb-10 md:pt-28">
        <div className="flex items-center gap-4 font-term text-xl leading-none">
          <span className="neon-violet">[05]</span>
          <span className="text-ink-400">{"//"}</span>
          <span className="text-ink-100 tracking-[0.15em]">LINK</span>
          <span aria-hidden className="neon-rule flex-1" />
          <span className="text-ink-400">END OF TAPE</span>
        </div>

        <div className="mt-10 grid grid-cols-12 gap-6 md:gap-8">
          <div className="col-span-12 lg:col-span-7">
            <p className="font-display text-6xl md:text-8xl neon-title">
              {HERO.name}
            </p>
            <p className="mt-4 font-term text-2xl text-volt-300">{HERO.role}</p>

            <WindowFrame
              title="contact.sh"
              className="mt-10"
              bodyClassName="px-4 py-4 md:px-6 md:py-5"
            >
              <p className="font-term text-xl text-ink-300">
                <span className="neon-cyan">guest@lyb-os</span>
                <span className="text-ink-500">:~$</span> contact --list
              </p>
              <ul className="mt-3 divide-y divide-ink-800">
                {contacts.map(([key, { name, href }]) => {
                  const row = (
                    <span className="grid grid-cols-[5.5rem_1fr_auto] sm:grid-cols-[7rem_1fr_auto] items-center gap-3 py-3">
                      <span className="font-term text-lg uppercase tracking-[0.12em] text-accent-300">
                        {key}
                      </span>
                      <span className="flex min-w-0 items-center gap-3 text-sm sm:text-base text-ink-100 break-all">
                        <span aria-hidden className="text-volt-300">
                          {ICONS[key]}
                        </span>
                        {name}
                      </span>
                      <span aria-hidden className="font-term text-xl text-ink-500 group-hover:text-cyan-glow">
                        {href ? "↗" : "·"}
                      </span>
                    </span>
                  );
                  return (
                    <li key={key}>
                      {href ? (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group block -mx-2 px-2 hover:bg-accent-500/10 transition-colors"
                        >
                          {row}
                        </a>
                      ) : (
                        row
                      )}
                    </li>
                  );
                })}
              </ul>
            </WindowFrame>
          </div>

          <div className="col-span-12 lg:col-span-5">
            <WindowFrame title="arcade.exe" className="h-full" bodyClassName="h-full">
              <ContinueScreen />
            </WindowFrame>
          </div>
        </div>

        <div className="mt-16 flex flex-col gap-2 border-t border-ink-800 pt-5 font-term text-lg text-ink-500 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} LEE YUBI — ALL RIGHTS RESERVED</p>
          <p>
            SYSTEM STATUS: <span className="neon-cyan">ALL NOMINAL</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
