import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { PERSON_SCHEMA, PORTFOLIO, SITE } from "@/lib/constants";
import JsonLd from "@/components/json-ld";
import SystemMap from "@/components/ui/system-map";
import WindowFrame from "@/components/ui/window-frame";
import Header from "@/components/layout/header";

type Props = { params: Promise<{ id: string }> };

export function generateStaticParams() {
  return PORTFOLIO.map((item) => ({ id: item.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const item = PORTFOLIO.find((p) => p.slug === id);
  if (!item) return {};
  const title = `${item.title} — ${item.subTitle}`;
  const description = item.description;
  const path = `/portfolio/${item.slug}`;
  return {
    title,
    description,
    keywords: [item.title, ...item.stack, "이유비", "포트폴리오"],
    alternates: { canonical: path },
    openGraph: {
      type: "article",
      url: path,
      title,
      description,
      siteName: SITE.name,
      locale: "ko_KR",
    },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function PortfolioDetailPage({ params }: Props) {
  const { id } = await params;
  const index = PORTFOLIO.findIndex((p) => p.slug === id);
  if (index === -1) notFound();

  const item = PORTFOLIO[index];
  const prev = PORTFOLIO[index - 1];
  const next = PORTFOLIO[index + 1];

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CreativeWork",
          name: item.title,
          headline: `${item.title} — ${item.subTitle}`,
          description: item.description,
          url: `${SITE.url}/portfolio/${item.slug}`,
          dateCreated: item.date.replace(".", "-"),
          inLanguage: "ko-KR",
          keywords: item.stack.join(", "),
          author: PERSON_SCHEMA,
        }}
      />
      <Header />
      <main className="min-h-screen pt-20 md:pt-24 pb-20 px-4 sm:px-6 md:px-12">
        <div className="max-w-7xl mx-auto">
          <Link
            href="/#portfolio"
            className="inline-flex items-center gap-2 font-term text-xl uppercase tracking-[0.1em] text-ink-300 hover:text-cyan-glow transition-colors"
          >
            <span aria-hidden>◄</span> Eject — Back to Index
          </Link>

          <div className="mt-10 flex items-center gap-4 font-term text-xl leading-none">
            <span className="neon-violet">[ROM-{String(index + 1).padStart(2, "0")}]</span>
            <span className="text-ink-400">{"//"}</span>
            <span className="text-ink-100 tracking-[0.15em]">{item.slug.toUpperCase()}.EXE</span>
            <span aria-hidden className="neon-rule flex-1" />
            <span className="text-ink-400">{item.date}</span>
          </div>

          <h1 className="mt-8 font-display text-[clamp(3rem,13vw,9rem)] uppercase neon-title">
            {item.title}
          </h1>
          <p className="mt-5 max-w-2xl text-xl md:text-2xl font-semibold leading-snug text-accent-300">
            {item.subTitle}
          </p>

          <div className="mt-12 grid grid-cols-12 gap-6">
            <WindowFrame
              title="schematic.map"
              className="col-span-12 lg:col-span-8"
              bodyClassName="p-3 md:p-4"
            >
              <p className="mb-2 font-term text-lg text-ink-400">
                노드를 눌러 각 부분의 역할을 확인하세요
              </p>
              <SystemMap nodes={item.nodes} links={item.links} />
            </WindowFrame>

            <div className="col-span-12 lg:col-span-4 flex flex-col gap-6">
              <WindowFrame title="readme.txt">
                <p className="font-term text-xl text-ink-400">$ cat readme.txt</p>
                <p className="mt-3 text-base leading-loose text-ink-100">{item.description}</p>
              </WindowFrame>

              <WindowFrame title="specs.cfg">
                <dl className="space-y-3">
                  <div className="flex items-baseline justify-between gap-4">
                    <dt className="font-term text-lg text-accent-300">RELEASE</dt>
                    <dd className="font-term text-xl text-ink-50">{item.date}</dd>
                  </div>
                  <div>
                    <dt className="font-term text-lg text-accent-300">STACK</dt>
                    <dd className="mt-2 flex flex-wrap gap-1.5">
                      {item.stack.map((tech) => (
                        <span
                          key={tech}
                          className="border border-volt-500/40 bg-volt-500/10 px-2 font-term text-lg leading-snug text-volt-100"
                        >
                          {tech}
                        </span>
                      ))}
                    </dd>
                  </div>
                </dl>
              </WindowFrame>
            </div>
          </div>

          <nav
            aria-label="다른 프로젝트"
            className="mt-16 grid grid-cols-1 gap-4 sm:grid-cols-2"
          >
            {prev ? (
              <Link
                href={`/portfolio/${prev.slug}`}
                className="group win px-5 py-4 hover:shadow-[0_0_0_1px_rgba(94,231,255,0.7),0_0_30px_rgba(94,231,255,0.2)] transition-shadow"
              >
                <p className="font-term text-lg uppercase text-ink-400">◄ Prev ROM</p>
                <p className="mt-1 font-display text-2xl md:text-3xl uppercase text-ink-100 group-hover:neon-title">
                  {prev.title}
                </p>
              </Link>
            ) : (
              <div className="hidden sm:block" />
            )}
            {next && (
              <Link
                href={`/portfolio/${next.slug}`}
                className="group win px-5 py-4 text-right hover:shadow-[0_0_0_1px_rgba(94,231,255,0.7),0_0_30px_rgba(94,231,255,0.2)] transition-shadow"
              >
                <p className="font-term text-lg uppercase text-ink-400">Next ROM ►</p>
                <p className="mt-1 font-display text-2xl md:text-3xl uppercase text-ink-100 group-hover:neon-title">
                  {next.title}
                </p>
              </Link>
            )}
          </nav>
        </div>
      </main>
    </>
  );
}
