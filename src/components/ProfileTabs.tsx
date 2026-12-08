"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useOptimistic, useTransition, type MouseEvent } from "react";
import { useI18n } from "@/i18n/client";
import { TABS, userPageHref, type Tab } from "@/lib/tabs";

type Props = {
  username: string;
  current: Tab;
  /** Período escolhido pela pessoa (do endereço), ou undefined se ela não escolheu. */
  period?: string;
};

/**
 * Abas: Visão geral sozinha e, depois de um traço, Recap | Grade | Tops | Caixote. A aba ativa fica preenchida com a cor do texto (creme no escuro, carvão no claro);
 * o laranja fica só para os botões de ação. Cada aba tem a largura do próprio nome
 * (assim as 5 cabem em 360 px, também em espanhol).
 * Continuam sendo links (a aba fica no endereço), mas o destaque muda na hora do toque,
 * sem esperar a página nova chegar do servidor.
 */
export function ProfileTabs({ username, current, period }: Props) {
  const router = useRouter();
  const { lang, t: dict } = useI18n();
  const [, startTransition] = useTransition();
  // Mostra a aba tocada imediatamente; volta ao valor real se a navegação falhar.
  const [shown, setShown] = useOptimistic(current);

  function go(e: MouseEvent<HTMLAnchorElement>, tab: Tab, href: string) {
    // Ctrl/Cmd+clique (abrir em outra aba) segue o comportamento normal do link.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (tab === shown) return;
    startTransition(() => {
      setShown(tab);
      router.push(href, { scroll: false });
    });
  }

  return (
    <nav aria-label={dict.profile.tabsLabel} className="w-full sm:w-auto">
      <ul className="flex w-full items-center gap-0.5 sm:inline-flex sm:w-auto sm:gap-1">
        {TABS.map((t) => {
          const active = t.value === shown;
          const href = userPageHref(username, t.value, period, lang);
          return (
            <Fragment key={t.value}>
              {t.value === "recap" && (
                // Separa a Visão geral das abas que fazem imagens.
                <li aria-hidden className="flex shrink-0 items-center px-1 sm:px-2">
                  <span className="h-5 w-px bg-line" />
                </li>
              )}
              <li className="flex-auto">
                <Link
                  href={href}
                  onClick={(e) => go(e, t.value, href)}
                  aria-current={active ? "page" : undefined}
                  scroll={false}
                  className={
                    "flex items-center justify-center gap-1.5 rounded-full px-1.5 py-2 text-[11px] font-bold whitespace-nowrap transition-colors duration-200 ease-smooth focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink min-[400px]:px-2 min-[400px]:text-xs sm:gap-2 sm:px-3.5 sm:text-sm " +
                    (active ? "bg-ink text-room" : "text-soft hover:bg-card-2 hover:text-ink")
                  }
                >
                  {t.value === "overview" ? (
                    <OverviewIcon />
                  ) : t.value === "recap" ? (
                    <StoryIcon />
                  ) : t.value === "grade" ? (
                    <GridIcon />
                  ) : t.value === "tops" ? (
                    <TopsIcon />
                  ) : (
                    <CrateIcon />
                  )}
                  {dict.profile.tabs[t.value]}
                </Link>
              </li>
            </Fragment>
          );
        })}
      </ul>
    </nav>
  );
}

const iconProps = {
  "aria-hidden": true,
  viewBox: "0 0 24 24",
  className: "hidden size-3.5 shrink-0 min-[420px]:block sm:size-4",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

/** Disco com o selo: a visão geral do período. */
function OverviewIcon() {
  return (
    <svg {...iconProps}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

/** Retângulo em pé, como um story. */
function StoryIcon() {
  return (
    <svg {...iconProps}>
      <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
      <path d="M9.5 7h5M9.5 16h5" />
    </svg>
  );
}

/** Grade 2x2 de capas. */
function GridIcon() {
  return (
    <svg {...iconProps}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
    </svg>
  );
}

/** Três barras de ranking (cartões de tops). */
function TopsIcon() {
  return (
    <svg {...iconProps}>
      <path d="M4 19.5h16" />
      <rect x="5" y="10" width="3.5" height="6.5" rx="0.8" />
      <rect x="10.25" y="5" width="3.5" height="11.5" rx="0.8" />
      <rect x="15.5" y="12" width="3.5" height="4.5" rx="0.8" />
    </svg>
  );
}

/** Caixote de discos visto de frente, com as capas aparecendo. */
function CrateIcon() {
  return (
    <svg {...iconProps}>
      <path d="M6.5 10V5.5h4V10M13 10V4h4.5v6" />
      <rect x="3.5" y="10" width="17" height="10" rx="1.5" />
      <path d="M8.5 15h7" />
    </svg>
  );
}
