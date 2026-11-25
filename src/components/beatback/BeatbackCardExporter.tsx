"use client";

import { useEffect, useRef, useState } from "react";
import { ExportButtons } from "@/components/ExportButtons";
import { VinylLoader } from "@/components/VinylLoader";
import { useBeatbackI18n } from "@/i18n/beatback/client";
import {
  BEATBACK_CARDS,
  beatbackFilename,
  drawBeatbackCard,
  type BeatbackCardId,
} from "@/lib/beatback/cards";
import type { QuarterId } from "@/lib/beatback/dates";
import type { BeatbackData } from "@/lib/beatback/loader";
import type { YearPaletteProfile } from "@/lib/beatback/stats";
import { VINYL_STYLES, type VinylStyle } from "@/lib/beatback/vinyl-splatter";
import { loadImage, pageFontFamily, waitForFonts } from "@/lib/canvas/image";
import { useCanvasSnapshot } from "@/lib/canvas/use-snapshot";
import { coverUrl } from "@/lib/grid/layout";

type Props = {
  data: BeatbackData;
  palette: YearPaletteProfile;
  initialCard?: BeatbackCardId;
  onBack: () => void;
};

type LoadedCovers = {
  album1: HTMLImageElement | null;
  quarters: Partial<Record<QuarterId, HTMLImageElement | null>>;
  /** Capas dos 5 álbuns mais ouvidos (faixa da contracapa). */
  strip: (HTMLImageElement | null)[];
};

/**
 * Estúdio de cartões 9:16 (1620 x 2880 px) do Beatback 2026:
 * desenha a Contracapa Oficial e os cartões dos capítulos no navegador com escolha de vinil e "@".
 */
export function BeatbackCardExporter({ data, palette, initialCard = "backsleeve", onBack }: Props) {
  const { lang, b } = useBeatbackI18n();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [snapshot, takeSnapshot] = useCanvasSnapshot();

  const [cardId, setCardId] = useState<BeatbackCardId>(initialCard);
  const [vinylStyle, setVinylStyle] = useState<VinylStyle>("splatter");
  const [showUsername, setShowUsername] = useState(true);
  const [font, setFont] = useState<string | null>(null);
  const [covers, setCovers] = useState<LoadedCovers>({ album1: null, quarters: {}, strip: [] });
  const [coversReady, setCoversReady] = useState(false);

  // Aguarda a DM Sans antes de desenhar no canvas.
  useEffect(() => {
    let alive = true;
    const family = pageFontFamily();
    waitForFonts(family).then(() => {
      if (alive) setFont(family);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Carrega as capas nítidas (com CORS) necessárias para os cartões: 300px rápido e 600px para a capa nº 1.
  useEffect(() => {
    let alive = true;
    const album1Url = data.albumOfYear?.album.imageUrl ?? null;
    const qEntries = data.quarters.quarters.map((q) => [q.id, data.quarters.covers[q.id] ?? null] as const);

    const stripUrls = data.topAlbums.slice(0, 5).map((a) => a.imageUrl);
    Promise.all([
      album1Url ? loadImage(coverUrl(album1Url, 600), 12_000) : Promise.resolve(null),
      Promise.all(stripUrls.map((u) => (u ? loadImage(coverUrl(u, 300), 10_000) : Promise.resolve(null)))),
      Promise.all(
        qEntries.map(async ([id, url]) => [id, url ? await loadImage(coverUrl(url, 300), 10_000) : null] as const),
      ),
    ]).then(([album1, strip, qImgs]) => {
      if (!alive) return;
      const quarters: Partial<Record<QuarterId, HTMLImageElement | null>> = {};
      for (const [id, img] of qImgs) quarters[id] = img;
      setCovers({ album1, quarters, strip });
      setCoversReady(true);
    });

    return () => {
      alive = false;
    };
  }, [data]);

  // Redesenha o cartão sempre que o usuário troca de cartão, acabamento do vinil ou visibilidade do @.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !font) return;
    drawBeatbackCard(canvas, {
      cardId,
      data,
      palette,
      vinylStyle,
      showUsername,
      lang,
      font,
      covers,
    });
    if (coversReady) takeSnapshot(canvas);
  }, [cardId, data, palette, vinylStyle, showUsername, lang, font, covers, coversReady, takeSnapshot]);

  const ex = b.export;
  const showsVinyl = cardId === "backsleeve" || cardId === "pressing";
  const ready = Boolean(font) && coversReady;

  return (
    <div className="mx-auto flex w-full max-w-[460px] flex-1 flex-col gap-4 py-1 sm:py-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-3.5 py-1.5 text-xs font-bold text-ink transition hover:border-line-strong"
        >
          <span aria-hidden>←</span>
          <span>{ex.backToStories}</span>
        </button>
        <span className="text-[11px] font-medium uppercase tracking-wider tabular-nums text-soft">1620 × 2880</span>
      </div>

      <section className="flex flex-col gap-4 rounded-[28px] border border-stage-line bg-stage p-4 text-stage-ink shadow-2xl shadow-black/45 motion-safe:animate-rise sm:p-5">
        <div className="space-y-1">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-amber">{ex.studioEyebrow}</p>
          <h2 className="text-xl font-extrabold tracking-tight text-stage-ink">{ex.studioTitle}</h2>
          <p className="text-xs leading-relaxed text-stage-soft">{ex.studioHint}</p>
        </div>

        {/* Seletor dos 5 cartões */}
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5" role="tablist" aria-label={ex.studioTitle}>
          {BEATBACK_CARDS.map((id) => {
            const active = id === cardId;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCardId(id)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition duration-200 ${
                  active
                    ? "bg-amber text-amber-ink"
                    : "border border-stage-line bg-stage-card text-stage-soft hover:border-amber/50 hover:text-stage-ink"
                }`}
              >
                {ex.cards[id]}
              </button>
            );
          })}
        </div>

        {/* Prévia ao vivo 9:16 do Canvas (+ <img> no toque longo em celulares) */}
        <div className="relative mx-auto aspect-[9/16] w-full max-w-[320px] overflow-hidden rounded-2xl border border-stage-line bg-[#15120F] shadow-xl shadow-black/60">
          <canvas
            ref={canvasRef}
            className="block h-full w-full"
            aria-label={`${ex.cards[cardId]} · ${ex.shareTitle(data.user.username)}`}
          />
          {snapshot && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={snapshot}
              alt={`${ex.cards[cardId]} · ${ex.shareTitle(data.user.username)}`}
              className="absolute inset-0 h-full w-full object-contain"
            />
          )}
          {!font && (
            <div className="absolute inset-0 flex items-center justify-center bg-stage/90">
              <VinylLoader label={ex.preparing} size="sm" />
            </div>
          )}
        </div>

        {/* Controles compactos: acabamento do vinil + visibilidade do @ */}
        <div className="flex flex-col gap-2.5 rounded-2xl border border-stage-line bg-stage-card p-3">
          {showsVinyl && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-stage-soft">{ex.vinylStyleLabel}</span>
              <div className="inline-flex rounded-full border border-stage-line bg-stage p-0.5">
                {VINYL_STYLES.map((style) => {
                  const active = vinylStyle === style;
                  return (
                    <button
                      key={style}
                      type="button"
                      onClick={() => setVinylStyle(style)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                        active ? "bg-amber text-amber-ink" : "text-stage-soft hover:text-stage-ink"
                      }`}
                    >
                      {ex.vinylStyles[style]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-stage-ink">{ex.showHandle}</span>
            <button
              type="button"
              role="switch"
              aria-checked={showUsername}
              onClick={() => setShowUsername((v) => !v)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
                showUsername ? "border-amber bg-amber" : "border-stage-line bg-stage"
              }`}
            >
              <span
                aria-hidden
                className={`inline-block size-4 rounded-full transition-transform ${
                  showUsername ? "translate-x-5 bg-amber-ink" : "translate-x-1 bg-stage-soft"
                }`}
              />
            </button>
          </div>
        </div>

        {/* Baixar PNG/JPEG ou Compartilhar */}
        <ExportButtons
          canvasRef={canvasRef}
          filename={beatbackFilename(data.user.username, cardId, data.year)}
          shareTitle={ex.shareTitle(data.user.username)}
          disabled={!ready}
        />
      </section>
    </div>
  );
}
