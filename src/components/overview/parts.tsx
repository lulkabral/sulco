"use client";

import { createContext, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import type { CoverLookup } from "@/lib/artist-image";
import { coverUrl, thumbUrl } from "@/lib/grid/layout";
import { findCover } from "@/lib/lookups";
import type { RankChange } from "@/lib/rank-change";

/** Um item das listas da Visão geral, com a imagem já conhecida ou onde buscá-la. */
export type OvItem = {
  rank: number;
  name: string;
  /** Artista (músicas e álbuns); vazio para artistas. */
  artist: string;
  playcount: number;
  image: string | null;
  lookup?: CoverLookup;
};

/**
 * Prioridade das buscas de capa das imagens dentro deste bloco. A ficha aberta usa "high" para
 * passar na frente das capas da página que fica por trás dela (mesma fila do site).
 */
export const ImagePriority = createContext<"high" | "low">("low");

/**
 * Imagem de capa ou foto. Sem imagem conhecida, busca pela nossa rota quando o item chega
 * perto da tela (fila única do site, 3 por vez). Sem nada, mostra a inicial do nome.
 */
export function OvImage({
  image,
  lookup,
  name,
  size = 300,
  className = "",
  position,
}: {
  image: string | null;
  lookup?: CoverLookup;
  name: string;
  /** 174 (miniatura), 300 ou 600 px. */
  size?: 174 | 300 | 600;
  className?: string;
  /** Ponto da foto que fica à vista quando ela é recortada (ex.: "center 22%" para rostos). */
  position?: string;
}) {
  const priority = useContext(ImagePriority);
  const [fetched, setFetched] = useState<{ key: string; url: string | null } | null>(null);
  const ref = useRef<HTMLSpanElement>(null);
  const key = lookup ? `${lookup.type}\u0000${lookup.artist}\u0000${lookup.name}` : "";
  const url = image ?? (fetched?.key === key ? fetched.url : null);
  // Endereços a tentar, nesta ordem: o tamanho pedido, a miniatura e o original. A CDN do
  // Last.fm às vezes responde 404 num tamanho e não no outro; se todos falharem, fica a inicial.
  const candidates = url ? [...new Set([size === 174 ? thumbUrl(url) : coverUrl(url, size), thumbUrl(url), url])] : [];
  const [failed, setFailed] = useState<{ url: string; count: number } | null>(null);
  const tries = failed?.url === url ? failed.count : 0;
  const src = candidates[tries];

  useEffect(() => {
    if (image || !lookup) return;
    let alive = true;
    const run = () => findCover(lookup, priority).then((u) => alive && setFetched({ key, url: u }));
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      run();
      return () => {
        alive = false;
      };
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        run();
      },
      // Dentro da ficha (que rola sozinha), a folga precisa valer para a rolagem dela.
      { root: el.closest("dialog"), rootMargin: "300px" },
    );
    observer.observe(el);
    return () => {
      alive = false;
      observer.disconnect();
    };
  }, [image, key]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!src) {
    return (
      <span
        ref={ref}
        aria-hidden
        className={`flex items-center justify-center bg-card-2 font-extrabold uppercase text-terra-text ${className}`}
      >
        {name.charAt(0)}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      onError={() => url && setFailed({ url, count: tries + 1 })}
      loading="lazy"
      decoding="async"
      className={`object-cover ${className}`}
      style={position ? { objectPosition: position } : undefined}
    />
  );
}

/**
 * Sobe, caiu ou é novo, comparado ao período anterior. Novo é a bolinha azul de sempre
 * (com o texto só para leitor de tela); mesma posição não mostra nada.
 */
export function Trend({ change, className = "" }: { change: RankChange | null | undefined; className?: string }) {
  const { t } = useI18n();
  if (!change || change.status === "same") return null;
  if (change.status === "new") {
    return (
      <span className={`inline-flex items-center ${className}`} title={t.overview.trend.new}>
        <span aria-hidden className="block size-2 rounded-full bg-trend-new" />
        <span className="sr-only">{t.overview.trend.new}</span>
      </span>
    );
  }
  const up = change.status === "up";
  return (
    <span
      className={`text-xs font-bold whitespace-nowrap tabular-nums ${up ? "text-trend-up" : "text-trend-down"} ${className}`}
      title={up ? t.overview.trend.up(change.delta) : t.overview.trend.down(change.delta)}
    >
      <span aria-hidden>{up ? "▲" : "▼"}</span>
      {change.delta}
      <span className="sr-only">{up ? t.overview.trend.up(change.delta) : t.overview.trend.down(change.delta)}</span>
    </span>
  );
}

/** Cartão de seção da Visão geral, com título e um canto à direita (contagem, atalho). */
/** Cor de destaque do cartão (posições, barras, selo do vinil), ou terracota se não houver. */
export const SEC = "var(--sec,var(--color-terra-text))";

export function OvCard({
  id,
  title,
  aside,
  tone,
  dot,
  count,
  children,
}: {
  id: string;
  title: string;
  aside?: ReactNode;
  /** Cor da seção (Artistas, Álbuns, Músicas): vale para as posições, barras e a bolinha do título. */
  tone?: string;
  /** Fundo da bolinha do título, se for diferente de `tone` (Gêneros: as cores dos gêneros). */
  dot?: string;
  /** Total ao lado do título ("148 diferentes"). */
  count?: string | null;
  children: ReactNode;
}) {
  const style = tone ? ({ "--sec": tone } as CSSProperties) : undefined;
  return (
    <section aria-labelledby={id} style={style} className="min-w-0 rounded-[24px] border border-line bg-card p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id={id} className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-lg font-extrabold leading-tight tracking-tight text-ink sm:text-xl">
          <span className="inline-flex items-center gap-2">
            {(tone || dot) && <i aria-hidden className="block size-2.5 shrink-0 rounded-full" style={{ background: dot ?? tone }} />}
            {title}
          </span>
          {count && <span className="text-[13px] font-semibold tracking-normal text-ink-faint">· {count}</span>}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/** Botão largo de "Ver mais" no pé das listas. */
export function MoreButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-3 flex min-h-11 w-full items-center justify-center rounded-full border border-line text-sm font-semibold text-soft transition-colors duration-200 ease-smooth hover:border-ink-faint hover:text-ink"
    >
      {children}
    </button>
  );
}

/** Barrinha proporcional embaixo do nome. */
export function Meter({ value, max }: { value: number; max: number }) {
  return (
    <span aria-hidden className="mt-1.5 block h-[3px] overflow-hidden rounded-full bg-rule">
      <span className="block h-full rounded-full" style={{ background: SEC, width: `${max > 0 ? (value / max) * 100 : 0}%` }} />
    </span>
  );
}

/** Barras pequenas por dia (ficha de detalhes e cartão do dia a dia). */
export function DayBars({ counts, height = "h-11" }: { counts: readonly number[]; height?: string }) {
  const max = Math.max(1, ...counts);
  return (
    <div aria-hidden className={`flex items-end gap-0.5 ${height}`}>
      {counts.map((n, i) => (
        <i
          key={i}
          className={`block min-h-0.5 flex-1 rounded-[2px] bg-terra-text ${n ? "opacity-90" : "opacity-15"}`}
          style={{ height: `${Math.max(4, (n / max) * 100)}%` }}
        />
      ))}
    </div>
  );
}
