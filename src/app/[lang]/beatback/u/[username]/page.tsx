import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { BeatbackExperience } from "@/components/beatback/BeatbackExperience";
import { BeatbackSoon } from "@/components/beatback/BeatbackSoon";
import { ErrorState } from "@/components/ErrorState";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { LogoLink } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { VinylLoader } from "@/components/VinylLoader";
import { getBeatbackI18n } from "@/i18n/beatback/server";
import { OG_LOCALE } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { isBeatbackLiveNow } from "@/lib/beatback/dates";
import { validateUsername } from "@/lib/lastfm/validate";

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/beatback/u/[username]">): Promise<Metadata> {
  const username = validateUsername(safeDecode((await params).username));
  const { lang, b } = await getBeatbackI18n();
  const title = username.ok ? b.meta.userTitle(username.value) : b.meta.title;
  const description = username.ok ? b.meta.userDescription(username.value) : b.meta.description;
  const ogUrl = `/og/beatback/${lang}`;
  return {
    title,
    description,
    openGraph: {
      title: `${title} · sulco`,
      description,
      locale: OG_LOCALE[lang],
      type: "website",
      images: [{ url: ogUrl, width: 1200, height: 630, alt: b.og.alt }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} · sulco`,
      description,
      images: [{ url: ogUrl, alt: b.og.alt }],
    },
    // Páginas de perfil nunca entram em buscadores (privacidade do username).
    robots: { index: false, follow: true },
  };
}

/** Página do Beatback 2026 de um perfil do Last.fm (Stories interativos + áudio de 30 s). */
export default function BeatbackUserPage({ params }: PageProps<"/[lang]/beatback/u/[username]">) {
  return (
    <main id="conteudo" className="flex w-full flex-1 flex-col">
      <header className="border-b border-rule">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <LogoLink />
            <BeatbackBadge />
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-3 py-4 sm:px-6">
        <Suspense
          fallback={
            <div className="flex flex-1 items-center justify-center py-12">
              <VinylLoader size="lg" />
            </div>
          }
        >
          <BeatbackProfile params={params} />
        </Suspense>
      </div>
    </main>
  );
}

async function BeatbackBadge() {
  const { href } = await getI18n();
  return (
    <Link
      href={href("/beatback")}
      className="rounded-full border border-line bg-card px-2.5 py-0.5 text-[11px] font-semibold text-terra-text transition hover:border-line-strong"
    >
      beatback 2026
    </Link>
  );
}

async function BeatbackProfile({ params }: Pick<PageProps<"/[lang]/beatback/u/[username]">, "params">) {
  const { username: rawUsername } = await params;
  const decoded = safeDecode(rawUsername);
  const valid = validateUsername(decoded);
  if (!valid.ok) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center py-8">
        <ErrorState code="BAD_REQUEST" username={decoded} />
      </div>
    );
  }
  // Trava da estreia (30/11/2026, 09h de Brasília), conferida no servidor em produção:
  // antes da hora, só a contagem; nenhum dado do Last.fm é carregado.
  // No `npm run dev`, fica liberado para testar o fluxo completo localmente sem mexer na data oficial.
  await connection();
  if (process.env.NODE_ENV === "production" && !isBeatbackLiveNow()) return <BeatbackSoon />;
  return <BeatbackExperience key={valid.value} username={valid.value} />;
}
