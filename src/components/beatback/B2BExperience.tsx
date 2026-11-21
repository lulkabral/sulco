"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useId, useState } from "react";
import { ErrorState } from "@/components/ErrorState";
import { VinylLoader } from "@/components/VinylLoader";
import { useI18n } from "@/i18n/client";
import { BeatbackLoadError, loadB2B, type B2BData } from "@/lib/beatback/loader";
import { formatNumber, formatPlays } from "@/lib/format";
import { thumbUrl } from "@/lib/grid/layout";
import type { ErrorCode } from "@/lib/lastfm/types";
import { validateUsername } from "@/lib/lastfm/validate";
import { VINYL_GROOVES, VINYL_SHEEN } from "@/lib/vinyl-color";
import { B2BCardExporter } from "./B2BCardExporter";

function DeckVinyl({
  username,
  coverUrl,
  accentClass,
}: {
  username: string;
  coverUrl: string | null;
  accentClass: string;
}) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-2">
      <div
        aria-hidden
        className="relative size-20 rounded-full border border-white/15 shadow-xl shadow-black/60 motion-safe:animate-spin-slow sm:size-28"
        style={{
          background:
            "repeating-radial-gradient(circle, var(--color-vinyl) 0 2px, var(--color-vinyl-groove) 2px 4px)",
        }}
      >
        <div className="pointer-events-none absolute inset-0 rounded-full" style={{ background: VINYL_GROOVES }} />
        <div className="pointer-events-none absolute inset-0 rounded-full" style={{ background: VINYL_SHEEN }} />
        <div className={`absolute inset-[27%] overflow-hidden rounded-full border border-black/50 ${accentClass}`}>
          {coverUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={thumbUrl(coverUrl)} alt="" className="h-full w-full object-cover" />
          )}
          <div className="absolute inset-[38%] rounded-full bg-vinyl ring-1 ring-white/25" />
        </div>
      </div>
      <span className="max-w-[5.5rem] truncate font-mono text-xs font-semibold text-stage-ink sm:max-w-[8rem]">
        @{username}
      </span>
    </div>
  );
}

/**
 * Set B2B 2026: compara dois perfis do Last.fm no ano e mostra sintonia,
 * artistas em comum e troca mútua de vinil.
 */
export function B2BExperience() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { lang, t, href } = useI18n();
  const idA = useId();
  const idB = useId();
  const errId = useId();

  const paramA = searchParams.get("a") ?? "";
  const paramB = searchParams.get("b") ?? "";

  const [inputA, setInputA] = useState(paramA);
  const [inputB, setInputB] = useState(paramB);
  const [formError, setFormError] = useState<string | null>(null);
  const [activePair, setActivePair] = useState<{ a: string; b: string } | null>(() => {
    const va = validateUsername(paramA);
    const vb = validateUsername(paramB);
    if (va.ok && vb.ok && va.value.toLowerCase() !== vb.value.toLowerCase()) {
      return { a: va.value, b: vb.value };
    }
    return null;
  });

  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(Boolean(activePair));
  const [data, setData] = useState<B2BData | null>(null);
  const [loadError, setLoadError] = useState<ErrorCode | null>(null);
  const [copied, setCopied] = useState(false);
  const [showCard, setShowCard] = useState(false);

  useEffect(() => {
    if (!activePair) return;
    const controller = new AbortController();
    loadB2B(activePair.a, activePair.b, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setData(res);
        setLoadError(null);
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        const code: ErrorCode = err instanceof BeatbackLoadError ? err.code : "LASTFM_DOWN";
        setLoadError(code);
        setData(null);
        setLoading(false);
      });

    return () => controller.abort();
  }, [activePair, attempt]);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const va = validateUsername(inputA);
    const vb = validateUsername(inputB);
    if (!va.ok || !vb.ok) {
      setFormError(t.beatback.b2b.invalidUser);
      return;
    }
    if (va.value.toLowerCase() === vb.value.toLowerCase()) {
      setFormError(t.beatback.b2b.sameUser);
      return;
    }
    setFormError(null);
    setLoadError(null);
    setData(null);
    setShowCard(false);
    setLoading(true);
    setActivePair({ a: va.value, b: vb.value });
    router.replace(href(`/beatback/b2b?a=${encodeURIComponent(va.value)}&b=${encodeURIComponent(vb.value)}`), {
      scroll: false,
    });
  }

  const handleRetry = useCallback(() => {
    if (!activePair) return;
    setLoadError(null);
    setData(null);
    setLoading(true);
    setAttempt((n) => n + 1);
  }, [activePair]);

  function handleReset() {
    setActivePair(null);
    setData(null);
    setLoadError(null);
    setLoading(false);
    setCopied(false);
    setShowCard(false);
    router.replace(href("/beatback/b2b"), { scroll: false });
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  }

  const b = t.beatback.b2b;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 py-2 sm:py-6">
      {/* Cabeçalho da tela */}
      <div className="space-y-2">
        <p className="font-mono text-xs font-medium uppercase tracking-[0.16em] text-terra-text">{b.eyebrow}</p>
        <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">{b.title}</h1>
        <p className="max-w-xl text-sm leading-relaxed text-soft sm:text-base">{b.subtitle}</p>
      </div>

      {/* Formulário de dois perfis */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex flex-col gap-3 rounded-[26px] border border-line bg-card p-4 shadow-sm sm:p-5"
      >
        <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={idA} className="font-mono text-[11px] font-medium uppercase tracking-wider text-soft">
              {b.userALabel}
            </label>
            <input
              id={idA}
              type="text"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={b.userAPlaceholder}
              value={inputA}
              onChange={(e) => setInputA(e.target.value)}
              aria-describedby={formError ? errId : undefined}
              className="w-full rounded-full border border-line-strong bg-room px-4 py-2.5 text-base text-ink outline-none placeholder:text-ink-faint focus:border-terra focus:ring-2 focus:ring-terra/25"
            />
          </div>

          <div
            aria-hidden
            className="hidden size-10 items-center justify-center rounded-full border border-line bg-card-2 font-mono text-xs font-bold text-terra-text sm:flex"
          >
            B2B
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={idB} className="font-mono text-[11px] font-medium uppercase tracking-wider text-soft">
              {b.userBLabel}
            </label>
            <input
              id={idB}
              type="text"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder={b.userBPlaceholder}
              value={inputB}
              onChange={(e) => setInputB(e.target.value)}
              aria-describedby={formError ? errId : undefined}
              className="w-full rounded-full border border-line-strong bg-room px-4 py-2.5 text-base text-ink outline-none placeholder:text-ink-faint focus:border-terra focus:ring-2 focus:ring-terra/25"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          {formError ? (
            <p id={errId} role="alert" className="text-sm text-danger">
              {formError}
            </p>
          ) : (
            <span className="font-mono text-[11px] text-ink-faint">Last.fm · 2026</span>
          )}
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-full bg-cta px-5 py-2.5 text-sm font-bold text-cta-ink transition duration-200 ease-smooth hover:bg-cta-hover active:scale-[0.98] disabled:opacity-60"
          >
            <span>{loading ? b.loading : b.submit}</span>
            {!loading && <span aria-hidden>↗</span>}
          </button>
        </div>
      </form>

      {/* Carregamento */}
      {loading && (
        <div className="flex flex-col items-center justify-center gap-4 rounded-[28px] border border-stage-line bg-stage py-12 text-stage-ink">
          <VinylLoader label={b.loading} size="md" />
        </div>
      )}

      {/* Erro */}
      {loadError && !loading && <ErrorState code={loadError} onRetry={handleRetry} />}

      {/* Resultado no palco escuro */}
      {data && !loading && (
        <section className="flex flex-col gap-5 rounded-[30px] border border-stage-line bg-stage p-5 text-stage-ink shadow-2xl shadow-black/40 motion-safe:animate-rise sm:p-7">
          {/* Dois pratos + placar de sintonia */}
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="flex items-center justify-center gap-2.5 sm:gap-8">
              <DeckVinyl username={data.a.user.username} coverUrl={data.a.topCover} accentClass="bg-amber" />
              <div className="flex shrink-0 flex-col items-center">
                <span className="font-mono text-3xl font-extrabold tracking-tight text-amber tabular-nums sm:text-5xl">
                  {data.result.score}%
                </span>
                <span className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-stage-faint">
                  {b.syncLabel}
                </span>
              </div>
              <DeckVinyl username={data.b.user.username} coverUrl={data.b.topCover} accentClass="bg-terra" />
            </div>

            <div className="max-w-md space-y-1">
              <p className="text-xl font-extrabold tracking-tight text-stage-ink">{b.tiers[data.result.tier].name}</p>
              <p className="text-sm leading-relaxed text-stage-soft">{b.tiers[data.result.tier].line}</p>
            </div>

            {(data.a.totalPlays === 0 || data.b.totalPlays === 0) && (
              <p className="rounded-xl border border-amber/30 bg-amber/10 px-3 py-2 text-xs text-amber">
                {data.a.totalPlays === 0 ? b.emptyNote(data.a.user.username) : b.emptyNote(data.b.user.username)}
              </p>
            )}
          </div>

          {/* Artistas em comum */}
          <div className="rounded-2xl border border-stage-line bg-stage-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-amber">
                {b.sharedHeading(data.result.sharedCount)}
              </h2>
              <div className="flex items-center gap-3 font-mono text-[10px] text-stage-faint">
                <span className="inline-flex items-center gap-1">
                  <span className="size-2 rounded-full bg-amber" />@{data.a.user.username}
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="size-2 rounded-full bg-terra" />@{data.b.user.username}
                </span>
              </div>
            </div>

            {data.result.shared.length === 0 ? (
              <p className="mt-2.5 text-sm text-stage-soft">{b.noShared}</p>
            ) : (
              <ol className="mt-3 space-y-2.5">
                {data.result.shared.map((item) => {
                  const total = Math.max(1, item.playsA + item.playsB);
                  const pctA = Math.round((item.playsA / total) * 100);
                  return (
                    <li key={item.name} className="space-y-1">
                      <div className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="truncate font-bold text-stage-ink">{item.name}</span>
                        <span className="shrink-0 font-mono text-xs text-stage-soft tabular-nums">
                          {formatNumber(item.playsA, lang)} · {formatNumber(item.playsB, lang)}
                        </span>
                      </div>
                      <div className="flex h-2 w-full overflow-hidden rounded-full bg-stage-line">
                        <div className="h-full bg-amber" style={{ width: `${pctA}%` }} />
                        <div className="h-full bg-terra" style={{ width: `${100 - pctA}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          {/* Troca de Vinil (indicação mútua) */}
          <div className="space-y-2.5">
            <h2 className="font-mono text-xs font-medium uppercase tracking-wider text-amber">{b.swapHeading}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                {
                  from: data.a.user.username,
                  to: data.b.user.username,
                  artist: data.result.swap.fromAtoB,
                  cover: data.swapCovers.fromAtoB,
                },
                {
                  from: data.b.user.username,
                  to: data.a.user.username,
                  artist: data.result.swap.fromBtoA,
                  cover: data.swapCovers.fromBtoA,
                },
              ].map((card) => (
                <div
                  key={`${card.from}-${card.to}`}
                  className="flex items-center gap-3 rounded-2xl border border-stage-line bg-stage-card p-3.5"
                >
                  {card.cover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={thumbUrl(card.cover)}
                      alt={card.artist?.name ?? ""}
                      className="size-14 shrink-0 rounded-xl border border-stage-line object-cover"
                    />
                  ) : (
                    <div
                      aria-hidden
                      className="flex size-14 shrink-0 items-center justify-center rounded-xl border border-stage-line bg-stage text-stage-faint"
                    >
                      <span className="size-4 rounded-full bg-amber/70" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-mono text-[10px] uppercase tracking-wider text-stage-faint">
                      {b.swapPrompt(card.from, card.to)}
                    </p>
                    {card.artist ? (
                      <>
                        <p className="mt-0.5 truncate text-base font-extrabold text-stage-ink">{card.artist.name}</p>
                        <p className="font-mono text-[11px] text-amber tabular-nums">
                          {formatPlays(card.artist.playcount, lang)}
                        </p>
                      </>
                    ) : (
                      <p className="mt-1 text-xs text-stage-soft">{b.swapNone}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Ações */}
          <div className="flex flex-wrap items-center gap-2 border-t border-stage-line pt-4">
            <button
              type="button"
              onClick={() => setShowCard((v) => !v)}
              className="rounded-full bg-amber px-4 py-2 text-xs font-extrabold text-amber-ink transition hover:bg-amber-hover"
            >
              {showCard ? t.beatback.export.b2bClose : t.beatback.export.b2bButton}
            </button>
            <button
              type="button"
              onClick={handleCopyLink}
              className="rounded-full border border-stage-line bg-stage-card px-3.5 py-2 text-xs font-semibold text-stage-ink transition hover:border-amber/60"
            >
              {copied ? b.copied : b.copyLink}
            </button>
            <Link
              href={href(`/beatback/u/${encodeURIComponent(data.a.user.username)}`)}
              className="rounded-full border border-stage-line bg-stage-card px-3.5 py-2 text-xs font-semibold text-stage-ink transition hover:border-amber/60"
            >
              {b.openBeatback(data.a.user.username)}
            </Link>
            <Link
              href={href(`/beatback/u/${encodeURIComponent(data.b.user.username)}`)}
              className="rounded-full border border-stage-line bg-stage-card px-3.5 py-2 text-xs font-semibold text-stage-ink transition hover:border-amber/60"
            >
              {b.openBeatback(data.b.user.username)}
            </Link>
            <button
              type="button"
              onClick={handleReset}
              className="ml-auto text-xs font-semibold text-stage-soft underline underline-offset-4 hover:text-stage-ink"
            >
              {b.reset}
            </button>
          </div>

          {showCard && (
            <B2BCardExporter key={`${data.a.user.username}-${data.b.user.username}`} data={data} />
          )}
        </section>
      )}
    </div>
  );
}
