import type { Metadata } from "next";
import { CaixoteEditor } from "@/components/caixote/CaixoteEditor";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { LogoLink } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.caixote.title, description: t.caixote.description };
}

/** Caixote: a pessoa monta o próprio top de álbuns. Tudo é feito e guardado no navegador. */
export default async function CaixotePage() {
  const { t } = await getI18n();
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

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-3 py-8 sm:px-6 sm:py-10">
        <div className="flex max-w-2xl flex-col gap-2 px-1">
          <h1 className="text-4xl font-extrabold tracking-tight text-ink">{t.caixote.heading}</h1>
          <p className="text-lg text-soft">{t.caixote.intro}</p>
        </div>
        <CaixoteEditor />
      </div>
    </main>
  );
}
