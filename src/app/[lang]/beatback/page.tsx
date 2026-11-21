import type { Metadata } from "next";
import Link from "next/link";
import { BeatbackCountdown } from "@/components/beatback/BeatbackCountdown";
import { BeatbackUsernameForm } from "@/components/beatback/BeatbackUsernameForm";
import { SplatterVinyl } from "@/components/beatback/SplatterVinyl";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { LogoLink } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { OG_LOCALE } from "@/i18n/config";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { lang, t } = await getI18n();
  const ogUrl = `/og/beatback/${lang}`;
  return {
    title: t.beatback.meta.title,
    description: t.beatback.meta.description,
    openGraph: {
      title: `${t.beatback.meta.title} · sulco`,
      description: t.beatback.meta.description,
      locale: OG_LOCALE[lang],
      type: "website",
      images: [{ url: ogUrl, width: 1200, height: 630, alt: t.beatback.og.alt }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${t.beatback.meta.title} · sulco`,
      description: t.beatback.meta.description,
      images: [{ url: ogUrl, alt: t.beatback.og.alt }],
    },
  };
}

/** Página de entrada do Beatback 2026: busca de perfil, prévia dos 7 capítulos e convite ao Set B2B. */
export default async function BeatbackLandingPage() {
  const { t, href } = await getI18n();
  const l = t.beatback.landing;

  return (
    <main id="conteudo" className="flex w-full flex-1 flex-col">
      <header className="border-b border-rule">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <LogoLink />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      {/* Hero escuro em destaque com o Vinil Splatter da edição 2026 */}
      <section className="border-b border-stage-line bg-stage text-stage-ink">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-[1.25fr_auto] lg:gap-12">
          <div className="flex flex-col items-start gap-5">
            <BeatbackCountdown variant="stage" />

            <div className="space-y-3">
              <p className="font-mono text-xs font-medium uppercase tracking-[0.16em] text-amber">{l.eyebrow}</p>
              <h1 className="text-4xl font-extrabold tracking-[-0.045em] text-stage-ink sm:text-6xl">{l.title}</h1>
              <p className="max-w-xl text-base leading-relaxed text-stage-soft sm:text-lg">{l.subtitle}</p>
            </div>

            <div className="w-full max-w-md pt-1">
              <BeatbackUsernameForm variant="stage" />
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-stage-soft">
              <Link
                href={href("/beatback/b2b")}
                className="font-semibold text-amber underline underline-offset-4 transition hover:opacity-85"
              >
                {l.b2bCta} →
              </Link>
              <Link
                href={href("/")}
                className="font-semibold text-stage-soft underline underline-offset-4 transition hover:text-stage-ink"
              >
                ← {l.backMonthly}
              </Link>
            </div>
          </div>

          <div className="flex justify-center lg:justify-end">
            <SplatterVinyl
              swatches={["#E8A13A", "#B83E16", "#3D84FF", "#36D699", "#FF5BB2"]}
              seed="sulco-beatback-2026"
              spinning
              className="size-48 sm:size-60"
            />
          </div>
        </div>
      </section>

      {/* Prévia editorial dos 7 capítulos */}
      <section className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 sm:py-12">
        <div className="space-y-1.5">
          <p className="font-mono text-xs font-medium uppercase tracking-[0.16em] text-terra-text">{l.chaptersEyebrow}</p>
          <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{l.chaptersHeading}</h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {l.chapters.map((ch) => (
            <article key={ch.num} className="flex flex-col gap-1.5 rounded-[22px] border border-line bg-card p-4">
              <span className="font-mono text-xs font-medium text-terra-text">{ch.num}</span>
              <h3 className="text-base font-extrabold tracking-tight text-ink">{ch.title}</h3>
              <p className="text-sm leading-relaxed text-soft">{ch.body}</p>
            </article>
          ))}

          {/* 8º cartão: atalho vibrante para o Set B2B */}
          <Link
            href={href("/beatback/b2b")}
            className="group flex flex-col justify-between gap-3 rounded-[22px] bg-terra p-4 text-terra-ink transition duration-200 ease-smooth hover:bg-terra-hover"
          >
            <div className="space-y-1.5">
              <span className="font-mono text-xs font-medium uppercase tracking-wider opacity-85">{l.b2bEyebrow}</span>
              <h3 className="text-base font-extrabold tracking-tight">{l.b2bHeading}</h3>
              <p className="text-sm leading-relaxed opacity-90">{l.b2bBody}</p>
            </div>
            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wider">
              <span>{l.b2bCta}</span>
              <span aria-hidden className="transition-transform duration-200 group-hover:translate-x-0.5">
                →
              </span>
            </span>
          </Link>
        </div>
      </section>
    </main>
  );
}
