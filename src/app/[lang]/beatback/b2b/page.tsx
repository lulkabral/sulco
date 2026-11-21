import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { B2BExperience } from "@/components/beatback/B2BExperience";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { LogoLink } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { VinylLoader } from "@/components/VinylLoader";
import { OG_LOCALE } from "@/i18n/config";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { lang, t } = await getI18n();
  const ogUrl = `/og/beatback/${lang}`;
  return {
    title: t.beatback.meta.b2bTitle,
    description: t.beatback.meta.b2bDescription,
    openGraph: {
      title: `${t.beatback.meta.b2bTitle} · sulco`,
      description: t.beatback.meta.b2bDescription,
      locale: OG_LOCALE[lang],
      type: "website",
      images: [{ url: ogUrl, width: 1200, height: 630, alt: t.beatback.og.alt }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${t.beatback.meta.b2bTitle} · sulco`,
      description: t.beatback.meta.b2bDescription,
      images: [{ url: ogUrl, alt: t.beatback.og.alt }],
    },
    // Pode carregar ?a=...&b=... com usernames: manter fora dos buscadores.
    robots: { index: false, follow: true },
  };
}

/** Página do Set B2B 2026: compara dois perfis do Last.fm no ano. */
export default async function BeatbackB2BPage() {
  const { href } = await getI18n();

  return (
    <main id="conteudo" className="flex w-full flex-1 flex-col">
      <header className="border-b border-rule">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <LogoLink />
            <Link
              href={href("/beatback")}
              className="rounded-full border border-line bg-card px-2.5 py-0.5 font-mono text-[11px] font-medium text-terra-text transition hover:border-line-strong"
            >
              beatback 2026
            </Link>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-6 sm:px-6">
        <Suspense
          fallback={
            <div className="flex flex-1 items-center justify-center py-12">
              <VinylLoader size="md" />
            </div>
          }
        >
          <B2BExperience />
        </Suspense>
      </div>
    </main>
  );
}
