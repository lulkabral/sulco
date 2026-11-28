"use client";

import { useEffect, useRef, useState } from "react";
import { ExportButtons } from "@/components/ExportButtons";
import { VinylLoader } from "@/components/VinylLoader";
import { useBeatbackI18n } from "@/i18n/beatback/client";
import { b2bFilename, drawB2BCard } from "@/lib/beatback/b2b-card";
import type { B2BData } from "@/lib/beatback/loader";
import { loadImage, pageFontFamily, waitForFonts } from "@/lib/canvas/image";
import { useCanvasSnapshot } from "@/lib/canvas/use-snapshot";
import { coverUrl } from "@/lib/grid/layout";

type Props = {
  data: B2BData;
};

type B2BCovers = {
  topA: HTMLImageElement | null;
  topB: HTMLImageElement | null;
  swapAtoB: HTMLImageElement | null;
  swapBtoA: HTMLImageElement | null;
};

/** Cartão 9:16 (1620 x 2880 px) do Set B2B 2026 pronto para baixar ou compartilhar no Stories/X. */
export function B2BCardExporter({ data }: Props) {
  const { lang, b } = useBeatbackI18n();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [snapshot, takeSnapshot] = useCanvasSnapshot();
  const [font, setFont] = useState<string | null>(null);
  const [covers, setCovers] = useState<B2BCovers>({
    topA: null,
    topB: null,
    swapAtoB: null,
    swapBtoA: null,
  });
  const [coversReady, setCoversReady] = useState(false);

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

  useEffect(() => {
    let alive = true;
    const loadSafe = (url: string | null) => (url ? loadImage(coverUrl(url, 300), 10_000) : Promise.resolve(null));
    Promise.all([
      loadSafe(data.a.topCover),
      loadSafe(data.b.topCover),
      loadSafe(data.swapCovers.fromAtoB),
      loadSafe(data.swapCovers.fromBtoA),
    ]).then(([topA, topB, swapAtoB, swapBtoA]) => {
      if (!alive) return;
      setCovers({ topA, topB, swapAtoB, swapBtoA });
      setCoversReady(true);
    });
    return () => {
      alive = false;
    };
  }, [data]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !font) return;
    drawB2BCard(canvas, { data, lang, font, covers });
    if (coversReady) takeSnapshot(canvas);
  }, [data, lang, font, covers, coversReady, takeSnapshot]);

  const ex = b.export;
  const shareTitle = ex.b2bShareTitle(data.a.user.username, data.b.user.username);
  const ready = Boolean(font) && coversReady;

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-stage-line bg-stage-card p-4 motion-safe:animate-rise">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-amber">{ex.studioEyebrow}</span>
        <span className="text-[11px] tabular-nums text-stage-faint">1620 × 2880</span>
      </div>

      <div className="relative mx-auto aspect-[9/16] w-full max-w-[300px] overflow-hidden rounded-2xl border border-stage-line bg-[#15120F] shadow-xl shadow-black/60">
        <canvas ref={canvasRef} className="block h-full w-full" aria-label={shareTitle} />
        {snapshot && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={snapshot} alt={shareTitle} className="absolute inset-0 h-full w-full object-contain" />
        )}
        {!font && (
          <div className="absolute inset-0 flex items-center justify-center bg-stage/90">
            <VinylLoader label={ex.preparing} size="sm" />
          </div>
        )}
      </div>

      <ExportButtons
        canvasRef={canvasRef}
        filename={b2bFilename(data.a.user.username, data.b.user.username, data.year)}
        shareTitle={shareTitle}
        disabled={!ready}
      />
    </div>
  );
}
