"use client";

import { useEffect, useId, useMemo, useState, type CSSProperties, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { PlayIcon } from "@/components/Icons";
import { useBeatbackI18n } from "@/i18n/beatback/client";
import { canvasToShareFile, downloadBlob } from "@/lib/canvas/export";
import { loadImage, waitForFonts } from "@/lib/canvas/image";
import { isInAppBrowser } from "@/lib/in-app-browser";
import { sharpImage } from "@/lib/beatback/sharp-image";
import {
  drawPoster,
  genreStickerLayout,
  initialPosterTheme,
  POSTER_EXPORT_SCALE,
  POSTER_H,
  POSTER_THEMES,
  POSTER_W,
  posterLogo,
  sealIconSvg,
  type PosterKind,
  type PosterTheme,
} from "@/lib/beatback/poster";
import { sealNumber, sealStyle } from "@/lib/beatback/seals";
import { cleanTitle } from "@/lib/beatback/side-b";
import type { StoryData } from "@/lib/beatback/story-data";
import { BB } from "@/lib/beatback/story-themes";
import { yearVinylRecipe, type PressedVinylRecipe } from "@/lib/beatback/vinyl-splatter";
import { usePlayerApi } from "../player/BeatbackPlayer";
import { Arm, Cover, Disc, DiscText, Halo, PressedVinyl, SharpSvgImage, Title, vinylBitmap, type CoverArt } from "../pieces";
import { delay, f, initials, rich, useSealText, type SceneProps } from "./SideA";

const { cobalto, ambar, creme } = BB;

/** O vinil do ano da pessoa: paleta curada (2–3 tons harmônicos) + 1 dos 6 padrões colecionadores. */
export function useYearVinyl(d: StoryData): PressedVinylRecipe {
  return useMemo(() => yearVinylRecipe(d.coverColors, d.pressing), [d.coverColors, d.pressing]);
}

const albumArt = (d: StoryData): CoverArt => {
  const a = d.albums[0];
  return {
    image: a?.image ?? null,
    bg: d.coverColors[0] ?? "#2a6fb0",
    accent: d.coverColors[1] ?? "#e8c23a",
    mark: initials(a?.name ?? ""),
    ink: creme,
    fallback: a ? { type: "album", artist: a.artist, name: a.name } : undefined,
  };
};

// ---------------------------------------------------------------------------------------------
// Pôster ao vivo (o mesmo layout do canvas em lib/beatback/poster.ts)
// ---------------------------------------------------------------------------------------------

type PosterProps = { kind: PosterKind; theme: PosterTheme; d: StoryData; on: boolean; recipe: PressedVinylRecipe; target: boolean };

function Poster({ kind, theme, d, on, recipe, target }: PosterProps) {
  const { b } = useBeatbackI18n();
  const p = b.story.poster;
  const t = b.story.fim;
  const seal = useSealText(d);
  const lg = posterLogo(kind, theme);
  const style = {
    "--bg": theme.bg,
    "--ink": theme.ink,
    "--acc": theme.acc,
    "--dot": theme.dot,
    "--lg": lg.disc,
    "--lgi": lg.ink,
  } as CSSProperties;
  const album = d.albums[0] ? cleanTitle(d.albums[0].name) : "";
  const genre = d.genres[0]?.name ?? null;
  const vinyl = <PressedVinyl recipe={recipe} seal={d.seal.id} sealData={seal.data} spin={false} target={on && target ? "hole" : undefined} />;
  const lists = (
    <div className="ptl">
      <div>
        <h4>{p.artists}</h4>
        <ol>
          {d.artists.slice(0, 5).map((a, i) => (
            <li key={a.name}>
              <em>{i + 1}</em>
              {a.name}
            </li>
          ))}
        </ol>
      </div>
      <div>
        <h4>{p.tracks}</h4>
        <ol>
          {d.tracks.slice(0, 5).map((tr, i) => (
            <li key={`${tr.artist}-${tr.title}`}>
              <em>{i + 1}</em>
              {cleanTitle(tr.title)}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
  const footer = (
    <div className="pft2">
      <span>{p.data}</span>
      <span className="pfr">
        <span>{b.pieces.site}</span>
        <span className="pmk">
          <svg viewBox="-10 -10 20 20" aria-hidden="true">
            <circle r="10" fill="var(--lg)" />
            <text y="4.2" textAnchor="middle" fontFamily="var(--bb-sans)" fontWeight="800" fontSize="13" fill="var(--lgi)">
              s
            </text>
          </svg>
          ulco
        </span>
      </span>
    </div>
  );
  const sticker = (diameter: number, st: CSSProperties) => {
    if (!genre) return null;
    const layout = genreStickerLayout(genre, diameter);
    return (
      <div className="phype" style={{ width: `${diameter}cqw`, height: `${diameter}cqw`, ...st }}>
        <small style={{ fontSize: `${layout.labelSize}cqw` }}>{p.genreSticker}</small>
        <span style={{ fontSize: `${layout.fontSize}cqw` }}>
          {layout.lines.map((line, i) => (
            <b key={i}>{line}</b>
          ))}
        </span>
      </div>
    );
  };

  if (kind === "press") {
    const dots = (
      [
        [31.4, 84, "var(--acc)", 1],
        [33.8, 92, "var(--ink)", 0.55],
      ] as const
    ).flatMap(([r, n, c, o]) =>
      Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2;
        return <circle key={`${r}-${i}`} cx={(64.5 + r * Math.cos(a)).toFixed(2)} cy={(67.5 + r * Math.sin(a)).toFixed(2)} r=".42" style={{ fill: c }} opacity={o} />;
      }),
    );
    return (
      <div className={`pcard ppa${on ? " on" : ""}`} style={style} aria-label={t.posterAria(t.tabPress)} aria-hidden={!on}>
        <div className="a pmono" style={{ left: "7cqw", right: "7cqw", top: "6cqw", display: "flex", justifyContent: "space-between", color: "var(--acc)" }}>
          <span>{p.kicker}</span>
          <span>{p.pressing(d.pressing)}</span>
        </div>
        <div className="a" style={{ left: "6cqw", top: "12cqw" }}>
          <p className="plogo">
            beatback<i>.</i>
          </p>
        </div>
        <svg className="a" style={{ left: 0, top: 0, width: "100cqw", height: "177.8cqw" }} viewBox="0 0 100 177.8" aria-hidden="true">
          {dots}
        </svg>
        <div className="a" style={{ left: "35.5cqw", top: "38.5cqw", width: "58cqw", zIndex: 1 }}>
          {vinyl}
        </div>
        <div className="a pcov" style={{ left: "5.5cqw", top: "43cqw", width: "48cqw", transform: "rotate(-3deg)", fontSize: "15cqw", zIndex: 2 }}>
          <Cover {...albumArt(d)} />
        </div>
        {sticker(18, { left: "2cqw", top: "36.5cqw", transform: "rotate(-12deg)", background: "var(--acc)", color: "var(--bg)" })}
        <div className="a pmono pcapt" style={{ left: "7cqw", right: "7cqw", top: "106cqw", color: "var(--acc)" }}>
          <span>
            {p.albumOfYear} · <b style={{ color: "var(--ink)" }}>{album}</b>
          </span>
        </div>
        <div className="a" style={{ left: "7cqw", right: "7cqw", top: "119cqw" }}>
          {lists}
        </div>
        {footer}
      </div>
    );
  }
  return (
    <div className={`pcard ppc${on ? " on" : ""}`} style={style} aria-label={t.posterAria(t.tabSeal)} aria-hidden={!on}>
      <div className="a" style={{ left: "-7cqw", top: "-26cqw", width: "114cqw" }}>
        {vinyl}
      </div>
      <div className="a pcov" style={{ left: "7cqw", top: "57cqw", width: "33cqw", transform: "rotate(-6deg)", fontSize: "10cqw" }}>
        <Cover {...albumArt(d)} />
      </div>
      {sticker(16.5, { left: "30.5cqw", top: "80.5cqw", transform: "rotate(10deg)", background: "var(--ink)", color: "var(--bg)" })}
      <div className="a pmono pcapt" style={{ left: "7cqw", right: "7cqw", top: "98cqw" }}>
        <span>
          {p.albumOfYear} · <b>{album}</b>
        </span>
        <span>{p.number(d.pressing)}</span>
      </div>
      <div className="a" style={{ left: "6cqw", top: "105cqw" }}>
        <p className="plogo" style={{ fontSize: "20.5cqw" }}>
          beatback<i style={{ color: "var(--dot)" }}>.</i>
        </p>
      </div>
      <div className="a" style={{ left: "7cqw", right: "7cqw", top: "128cqw" }}>
        {lists}
      </div>
      {footer}
    </div>
  );
}

/** Coluna de 9 cores à direita do pôster (radiogroup, com setas no teclado). */
function PosterColors({ value, onChange }: { value: number; onChange: (i: number) => void }) {
  const { b } = useBeatbackI18n();
  const t = b.story.fim;
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    e.stopPropagation();
    const next = (value + step + POSTER_THEMES.length) % POSTER_THEMES.length;
    onChange(next);
    (e.currentTarget.querySelectorAll<HTMLButtonElement>("button")[next] ?? null)?.focus();
  };
  return (
    <div className="pcols" role="radiogroup" aria-label={t.colorGroup} onKeyDown={onKey}>
      <small aria-hidden="true">{t.colorLabel}</small>
      {POSTER_THEMES.map((th, i) => (
        <button
          key={th.id}
          type="button"
          className={`pcol${i === value ? " on" : ""}`}
          role="radio"
          aria-checked={i === value}
          aria-label={t.colors[th.id as keyof typeof t.colors]}
          tabIndex={i === value ? 0 : -1}
          style={{ "--c": th.bg, "--d": th.acc } as CSSProperties}
          onClick={() => onChange(i)}
        />
      ))}
    </div>
  );
}

/** Lê a família de fonte resolvida de uma variável do Beatback (DM Sans ou DM Mono). */
function fontOf(varName: string): string {
  const root = document.querySelector(".bb");
  const v = root ? getComputedStyle(root).getPropertyValue(varName).trim() : "";
  return v || "sans-serif";
}

/** Carrega a capa maior (nítida no pôster); se falhar, a do tamanho de origem. */
async function loadSharp(url: string) {
  const big = sharpImage(url);
  return (big !== url ? await loadImage(big, 10_000) : null) ?? loadImage(url, 10_000);
}

/** Desenha o pôster em 2160 × 3840 (layout de 1080 × 1920 ampliado 2x) e devolve o arquivo. */
async function renderPosterFile(kind: PosterKind, theme: PosterTheme, d: StoryData, recipe: PressedVinylRecipe, texts: ReturnType<typeof posterTexts>) {
  const fonts = { sans: fontOf("--bb-sans"), mono: fontOf("--bb-mono") };
  await waitForFonts(fonts.sans, fonts.mono);
  const style = sealStyle(d.seal.id);
  const album = d.albums[0];
  const isGif = Boolean(album?.image && /\.gif(?:$|\?)/i.test(album.image));
  const [initialCover, iconImg] = await Promise.all([
    album?.image && !isGif ? loadSharp(album.image) : Promise.resolve(null),
    loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(sealIconSvg(style))}`, 5000),
  ]);
  let coverImg = initialCover;
  if (!coverImg && album) {
    try {
      const params = new URLSearchParams({ artist: album.artist, album: album.name, source: "deezer" });
      const res = await fetch(`/api/lastfm/album?${params}`);
      const body = res.ok ? ((await res.json()) as { imageUrl?: string | null }) : null;
      if (body?.imageUrl && body.imageUrl !== album.image) {
        coverImg = await loadSharp(body.imageUrl);
      }
    } catch {
      // Sem capa complementar: tenta a original se era GIF.
    }
    if (!coverImg && isGif && album.image) {
      coverImg = await loadImage(album.image, 10_000);
    }
  }
  const canvas = document.createElement("canvas");
  canvas.width = POSTER_W * POSTER_EXPORT_SCALE;
  canvas.height = POSTER_H * POSTER_EXPORT_SCALE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.imageSmoothingQuality = "high";
  ctx.scale(POSTER_EXPORT_SCALE, POSTER_EXPORT_SCALE);
  const art = albumArt(d);
  drawPoster(ctx, {
    kind,
    theme,
    texts: texts.poster,
    album: album ? cleanTitle(album.name) : "",
    cover: { image: coverImg, bg: art.bg, accent: art.accent ?? ambar, mark: art.mark ?? "", ink: creme },
    genre: d.genres[0]?.name ?? null,
    artists: d.artists.slice(0, 5).map((a) => a.name),
    tracks: d.tracks.slice(0, 5).map((t) => cleanTitle(t.title)),
    seal: { style, text: texts.seal, icon: iconImg },
    // O maior vinil do pôster (Selo) ocupa 114% da largura: desenhado nesse tamanho para não esticar.
    vinyl: vinylBitmap(recipe, Math.ceil(POSTER_W * 1.14 * POSTER_EXPORT_SCALE)),
    fonts,
  });
  return canvasToShareFile(canvas, texts.filename);
}

/** O pôster pronto em tela cheia: o print sai com a resolução toda do celular, e segurar a imagem salva. */
function PosterFullView({ url, onClose }: { url: string; onClose: () => void }) {
  const { b } = useBeatbackI18n();
  const t = b.story.fim;

  // Esc fecha; as outras teclas não chegam ao player enquanto a imagem está aberta.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  // Toques aqui não podem avançar nem pausar o player (o React leva os eventos do portal até ele).
  const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
  return createPortal(
    <div className="bb-full" role="dialog" aria-modal="true" aria-label={t.fullTitle} onPointerDown={stop} onPointerUp={stop} onClick={stop}>
      {/* eslint-disable-next-line @next/next/no-img-element -- imagem gerada no aparelho (blob), sem otimização do Next */}
      <img src={url} alt={t.fullTitle} />
      <button type="button" className="bb-full-close" onClick={onClose} autoFocus>
        {t.close}
      </button>
      <p className="bb-full-hint">{t.holdToSave}</p>
    </div>,
    document.body,
  );
}

function posterTexts(b: ReturnType<typeof useBeatbackI18n>["b"], d: StoryData, kind: PosterKind, seal: { name: string; data: string }) {
  const p = b.story.poster;
  const t = b.story.fim;
  return {
    poster: {
      kicker: p.kicker,
      pressing: p.pressing(d.pressing),
      albumOfYear: p.albumOfYear,
      genreSticker: p.genreSticker,
      artists: p.artists,
      tracks: p.tracks,
      data: p.data,
      site: b.pieces.site,
      number: p.number(d.pressing),
    },
    seal: {
      name: seal.name,
      data: seal.data,
      catalog: b.seals.catalog(String(sealNumber(d.seal.id)).padStart(2, "0")),
      aria: b.seals.aria(seal.name, seal.data),
    },
    filename: t.filename(kind === "press" ? "prensagem" : "selo", d.pressing),
    shareTitle: t.shareTitle,
  };
}

// ---------------------------------------------------------------------------------------------
// 17 · fim (contracapa)
// ---------------------------------------------------------------------------------------------

export function FimScene({ beat, d }: SceneProps) {
  const { b } = useBeatbackI18n();
  const t = b.story.fim;
  const api = usePlayerApi();
  const seal = useSealText(d);
  const recipe = useYearVinyl(d);
  const tabsId = useId();
  const [kind, setKind] = useState<PosterKind>("press");
  const [themes, setThemes] = useState<Record<PosterKind, number>>(() => ({
    press: initialPosterTheme("press", sealStyle(d.seal.id).l),
    seal: initialPosterTheme("seal", sealStyle(d.seal.id).l),
  }));
  const [busy, setBusy] = useState(false);
  const [full, setFull] = useState<string | null>(null);

  // Libera a imagem da memória quando a tela cheia fecha.
  useEffect(() => {
    if (!full) return;
    return () => URL.revokeObjectURL(full);
  }, [full]);

  // O braço levanta e o disco desacelera até parar.
  useEffect(() => {
    if (beat >= 1) api.setSpin(0);
  }, [beat, api]);

  /** Gera o pôster; `view` abre em tela cheia, senão baixa. */
  const run = async (view: boolean) => {
    if (busy) return;
    setBusy(true);
    try {
      const file = await renderPosterFile(kind, POSTER_THEMES[themes[kind]], d, recipe, posterTexts(b, d, kind, seal));
      if (!file) return;
      // No navegador de dentro de app (Instagram, TikTok...) o download falha sem aviso:
      // abre a imagem para a pessoa segurar e salvar.
      if (view || isInAppBrowser(navigator.userAgent)) setFull(URL.createObjectURL(file.blob));
      // "Baixar" salva direto no aparelho, como no resto do site (sem abrir o menu de compartilhar).
      else downloadBlob(file.blob, file.name);
    } finally {
      setBusy(false);
    }
  };

  const tabs: { kind: PosterKind; label: string }[] = [
    { kind: "press", label: t.tabPress },
    { kind: "seal", label: t.tabSeal },
  ];
  return (
    <>
      <div className={`tt${beat >= 2 ? " gone" : ""}`} style={{ top: "15cqh", width: "62cqw" }}>
        <PressedVinyl recipe={recipe} seal={d.seal.id} sealData={seal.data} />
        <Arm down lift={beat >= 1} />
      </div>
      <div className={`abs${beat >= 2 ? " gone" : ""}`} style={{ bottom: "9cqh" }}>
        <Title on={beat >= 0} large>
          {t.line1}
        </Title>
        <Title on={beat >= 0} delay={140} large>
          {t.line2}
        </Title>
        <p className={f(beat, 1, "t3 f")} style={{ marginTop: "2cqh" }}>
          {t.line3}
        </p>
      </div>
      <div className={`bkc${beat >= 2 ? " on" : ""}`} inert={beat < 2}>
        <div className="ptabs" role="tablist" aria-label={t.tabs}>
          {tabs.map((tab) => (
            <button
              key={tab.kind}
              type="button"
              role="tab"
              id={`${tabsId}-${tab.kind}`}
              aria-selected={kind === tab.kind}
              aria-controls={`${tabsId}-frame`}
              className={`ptab${kind === tab.kind ? " on" : ""}`}
              onClick={() => setKind(tab.kind)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="pframe" id={`${tabsId}-frame`} role="tabpanel" aria-labelledby={`${tabsId}-${kind}`}>
          {(["press", "seal"] as const).map((k) => (
            <Poster key={k} kind={k} theme={POSTER_THEMES[themes[k]]} d={d} on={kind === k} recipe={recipe} target={Boolean(d.hidden)} />
          ))}
          <button type="button" className="pfull" onClick={() => run(true)} disabled={busy} aria-label={t.fullOpen}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
            </svg>
          </button>
        </div>
        <PosterColors value={themes[kind]} onChange={(i) => setThemes((s) => ({ ...s, [kind]: i }))} />
        <div className="bk-btns">
          <button type="button" className="cta" onClick={() => run(false)} disabled={busy} aria-busy={busy}>
            {busy ? t.preparing : t.download}
          </button>
          <button type="button" className="ghost" onClick={() => api.go(0)}>
            {t.again}
          </button>
          {d.hidden && <span className="more">{t.more}</span>}
        </div>
      </div>
      {full && <PosterFullView url={full} onClose={() => setFull(null)} />}
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// faixa escondida
// ---------------------------------------------------------------------------------------------

export function EscondidaScene({ beat, d }: SceneProps) {
  const { b } = useBeatbackI18n();
  const t = b.story.escondida;
  const api = usePlayerApi();
  const clip = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const h = d.hidden;
  const label = "#1f3d2b";

  // O disco só começa a girar quando o braço desce (tempo 2).
  useEffect(() => {
    api.setSpin(beat >= 2 ? 1 : 0);
  }, [beat, api]);

  if (!h) return null;
  const text = `${h.track.title} · ${h.track.artist}`;
  return (
    <>
      <div className="abs" style={{ top: "15cqh" }}>
        <p className={f(beat, 0, "mono f")}>{t.kicker}</p>
      </div>
      <div className="abs" style={{ top: "19.5cqh" }}>
        <Title on={beat >= 1} large>
          {t.line1}
        </Title>
        <Title on={beat >= 1} delay={140} large>
          {t.line2}
        </Title>
      </div>
      <div className="abs" style={{ top: "35cqh" }}>
        <p className={f(beat, 2, "t3 f")} style={delay(900)}>
          {text}
        </p>
        <p className={f(beat, 2, "body f")} style={{ ...delay(1100), marginTop: "1cqh" }}>
          {rich(t.body)}
        </p>
        <div className={f(beat, 3, "btns f hbtns")} style={{ marginTop: "2.4cqh" }}>
          <button type="button" className="cta" onClick={() => api.setNowPlaying(text)}>
            <PlayIcon />
            {t.replay}
          </button>
          <button type="button" className="ghost" onClick={() => api.go(0)}>
            {t.again}
          </button>
        </div>
      </div>
      <div className={`hdisc${beat >= 1 ? " on" : ""}`}>
        <Halo kind="ecos" size={112} on={beat >= 2} c1="rgba(255,246,232,.35)" c2={ambar} radii={[91, 96]} />
        <Disc vinyl={cobalto} label={label}>
          {h.track.image ? (
            <>
              <defs>
                <clipPath id={`h${clip}`}>
                  <circle r="34" />
                </clipPath>
              </defs>
              <SharpSvgImage href={h.track.image} x="-34" y="-34" width="68" height="68" preserveAspectRatio="xMidYMid slice" clipPath={`url(#h${clip})`} />
            </>
          ) : (
            <>
              <circle cx="14" cy="-12" r="15" fill="#c9d84a" />
              <DiscText size={20} fill={creme} dy={20}>
                {initials(h.track.artist).slice(0, 1)}
              </DiscText>
            </>
          )}
          <text y="28" textAnchor="middle" fontFamily="var(--bb-mono)" fontSize="5" letterSpacing="1" fill={creme}>
            {t.side}
          </text>
        </Disc>
      </div>
      <div className={`harm${beat >= 2 ? " on" : ""}`}>
        <Arm />
      </div>
    </>
  );
}
