"use client";

// Bancada do desenho do Caixote (só no `npm run dev`): todas as opções da imagem com capas reais
// da busca. Os rótulos são os próprios ids das opções, sem texto de tela (não vai ao ar).

import { useEffect, useRef, useState } from "react";
import { dmMono } from "@/components/beatback/player/fonts";
import { loadImage, pageFontFamily, waitForFonts } from "@/lib/canvas/image";
import { renderCaixote, imageLuminance, samplePixels, type CaixoteDisc } from "@/lib/caixote/draw";
import {
  ARRANGEMENT_IDS,
  EXPORT_SCALE,
  FORMAT_IDS,
  caixoteLayout,
  capacity,
  type ArrangementId,
  type CaixoteFormat,
  type GapId,
  type LegendMode,
} from "@/lib/caixote/layout";
import {
  CAIXOTE_PALETTE_IDS,
  IMAGE_BLURS,
  IMAGE_DIMS,
  coverTheme,
  imageTheme,
  paletteTheme,
  type CaixoteBackground,
  type ImageBlur,
  type ImageDim,
} from "@/lib/caixote/theme";
import type { AlbumSearchResponse } from "@/lib/lastfm/types";

const QUERIES = ["madonna", "rosalia", "carly rae jepsen", "the marias", "tinashe", "charli xcx", "clairo", "mariah carey", "ayra starr"];

type Loaded = { disc: CaixoteDisc; img: HTMLImageElement | null };

export function CaixoteLab() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [pool, setPool] = useState<Loaded[]>([]);
  const [ready, setReady] = useState(false);
  const [arrangement, setArrangement] = useState<ArrangementId>("d25");
  const [format, setFormat] = useState<CaixoteFormat>("fit");
  const [legend, setLegend] = useState<LegendMode>("side");
  const [gap, setGap] = useState<GapId>("thin");
  const [bgKind, setBgKind] = useState<"palette" | "cover" | "image">("palette");
  const [paletteId, setPaletteId] = useState<string>("papel");
  const [dim, setDim] = useState<ImageDim>(0.5);
  const [blur, setBlur] = useState<ImageBlur>(1);
  const [title, setTitle] = useState("meus discos de 2026");
  const [holes, setHoles] = useState(true);
  const [exported, setExported] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      await waitForFonts(pageFontFamily(), "DM Mono");
      const found: Array<CaixoteDisc & { imageUrl?: string }> = [];
      for (const q of QUERIES) {
        const res = await fetch(`/api/lastfm/album-search?q=${encodeURIComponent(q)}`);
        if (!res.ok) continue;
        const body = (await res.json()) as AlbumSearchResponse;
        for (const r of body.results.slice(0, 11)) found.push({ album: r.album, artist: r.artist, imageUrl: r.imageUrl ?? undefined });
      }
      const loaded = await Promise.all(
        found.map(async (d) => ({ disc: { album: d.album, artist: d.artist }, img: d.imageUrl ? await loadImage(d.imageUrl) : null })),
      );
      if (alive) {
        setPool(loaded);
        setReady(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const scene = () => {
    const layout = caixoteLayout({ arrangement, format, legend, gap, hasTitle: title.trim() !== "" });
    const n = capacity(arrangement);
    // Com "buracos": o 4º espaço vazio e o 6º sem capa, para ver os dois casos.
    const slots = Array.from({ length: n }, (_, i) => (holes && i === 3 ? null : pool[i % Math.max(pool.length, 1)] ?? null));
    const discs = slots.map((s) => s?.disc ?? null);
    const covers = slots.map((s, i) => (holes && i === 5 ? null : s?.img ?? null));
    const bgImage = pool[2]?.img ?? null;
    let background: CaixoteBackground = { kind: "palette", paletteId };
    let theme = paletteTheme(paletteId);
    if (bgKind === "cover") {
      background = { kind: "cover" };
      const px = covers[0] ? samplePixels(covers[0]) : null;
      if (px) theme = coverTheme(px);
    } else if (bgKind === "image") {
      background = { kind: "image", dim, blur };
      theme = imageTheme(bgImage ? imageLuminance(bgImage) : 0, dim);
    }
    const holder = canvas.current?.closest("main");
    const monoFamily = (holder && getComputedStyle(holder).getPropertyValue("--font-dm-mono").trim()) || "monospace";
    return { layout, title, discs, covers, theme, background, backgroundImage: bgImage, fonts: { sans: pageFontFamily(), mono: monoFamily } };
  };

  useEffect(() => {
    if (!ready || !canvas.current) return;
    renderCaixote(canvas.current, scene(), 1, { emptyMarks: true, selected: 1 });
  });

  const exportPng = () => {
    const c = document.createElement("canvas");
    renderCaixote(c, scene(), EXPORT_SCALE);
    setExported(`${c.width}x${c.height}`);
  };

  const pick = <T extends string | number>(values: readonly T[], value: T, set: (v: T) => void, name: string) => (
    <div className="flex flex-wrap gap-1" data-group={name}>
      {values.map((v) => (
        <button
          key={String(v)}
          type="button"
          onClick={() => set(v)}
          className={`rounded-full border px-3 py-1 text-sm ${v === value ? "border-amber bg-amber/15" : "border-line"}`}
        >
          {String(v)}
        </button>
      ))}
    </div>
  );

  return (
    <main className={`${dmMono.variable} mx-auto grid max-w-6xl gap-6 p-4 lg:grid-cols-[minmax(0,1fr)_320px]`}>
      <div className="bg-stage rounded-2xl p-4">
        <canvas ref={canvas} className="mx-auto block h-auto max-h-[80vh] w-full object-contain" data-ready={ready} />
      </div>
      <div className="grid content-start gap-3">
        {pick(ARRANGEMENT_IDS, arrangement, setArrangement, "arrangement")}
        {pick(FORMAT_IDS, format, setFormat, "format")}
        {pick(["side", "below", "none"] as const, legend, setLegend, "legend")}
        {pick(["none", "thin", "wide"] as const, gap, setGap, "gap")}
        {pick(["palette", "cover", "image"] as const, bgKind, setBgKind, "bg")}
        {pick(CAIXOTE_PALETTE_IDS, paletteId as (typeof CAIXOTE_PALETTE_IDS)[number], setPaletteId, "palette")}
        {pick(IMAGE_DIMS, dim, setDim, "dim")}
        {pick(IMAGE_BLURS, blur, setBlur, "blur")}
        {pick([true, false].map(String), String(holes), (v) => setHoles(v === "true"), "holes")}
        <input className="rounded border border-line bg-card px-2 py-1" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="title" />
        <button type="button" onClick={exportPng} className="rounded-full border border-line px-3 py-1 text-sm" data-export>
          export {exported}
        </button>
      </div>
    </main>
  );
}
