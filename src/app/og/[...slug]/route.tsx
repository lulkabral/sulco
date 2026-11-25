/* eslint-disable @next/next/no-img-element -- imagem desenhada no servidor (next/og), não é página */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cacheLife } from "next/cache";
import { ImageResponse } from "next/og";
import { DICTS } from "@/i18n";
import { BEATBACK_DICTS } from "@/i18n/beatback";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@/i18n/config";
import { buildSplatterVinylDataUrl } from "@/lib/beatback/og-vinyl";
import { coverUrl } from "@/lib/grid/layout";
import { getShowcaseCovers } from "@/lib/lastfm/client";
import { THEME, TILE_COLORS } from "@/lib/theme";

// Rota única de prévia OG (1200 x 630) para economizar 1 Vercel Function (next/og + fontes TTF):
// - GET /og/pt, /og/en, /og/es                -> prévia principal da página inicial
// - GET /og/beatback/pt, /og/beatback/en, /es -> prévia exclusiva do Beatback 2026

const SIZE = { width: 1200, height: 630 };
const CACHE_HEADER = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800";

const HOME_LOCKUP_W = Math.round((582 * 64) / 200);
const HOME_LOCKUP_H = Math.round((187 * 64) / 200);
const BEATBACK_LOCKUP_W = Math.round((582 * 56) / 200);
const BEATBACK_LOCKUP_H = Math.round((187 * 56) / 200);

const SHELF = { left: 618, top: 106, side: 176, gap: 14, columns: 3 };
const SLOTS = 6;
const IMAGE_HOSTS = /^https:\/\/lastfm(?:-img)?\.freetls\.fastly\.net\//;

const VINYL_SRC = buildSplatterVinylDataUrl();

function resolveLocale(lang: string): Locale {
  return isLocale(lang) ? lang : DEFAULT_LOCALE;
}

/**
 * Capas da vitrine já baixadas (como data URL), guardadas por um dia.
 * Só busca no servidor de imagens do Last.fm (regra 8); capa que falhar fica de fora.
 */
async function showcaseImages(): Promise<string[]> {
  "use cache";
  const { covers } = await getShowcaseCovers();
  const images = await Promise.all(
    covers.slice(0, SLOTS).map(async (c) => {
      const url = coverUrl(c.imageUrl, 300);
      if (!IMAGE_HOSTS.test(url)) return null;
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
        const type = res.headers.get("content-type") ?? "";
        if (!res.ok || !/^image\/(jpeg|png)/.test(type)) return null;
        const data = Buffer.from(await res.arrayBuffer()).toString("base64");
        return `data:${type};base64,${data}`;
      } catch {
        return null;
      }
    }),
  );
  const ok = images.filter((i): i is string => i !== null);
  cacheLife(ok.length >= 4 ? { revalidate: 86_400, expire: 604_800 } : { revalidate: 300, expire: 900 });
  return ok;
}

/** DM Sans em TTF estático e o lockup escuro em SVG, compartilhados entre as duas prévias. */
async function loadAssets(): Promise<{ medium: string; extraBold: string; symbol: string }> {
  "use cache";
  cacheLife("max");
  const [medium, extraBold, symbol] = await Promise.all([
    readFile(join(process.cwd(), "assets/DMSans-500.ttf")),
    readFile(join(process.cwd(), "assets/DMSans-800.ttf")),
    readFile(join(process.cwd(), "public/brand/lockup-escuro.svg")),
  ]);
  return {
    medium: medium.toString("base64"),
    extraBold: extraBold.toString("base64"),
    symbol: symbol.toString("base64"),
  };
}

/** Peça abstrata (quadrado com círculo), para quando as capas não vierem. */
function Tile({ index, side }: { index: number; side: number }) {
  const color = TILE_COLORS[(index * 5) % TILE_COLORS.length];
  const dot = TILE_COLORS[(index * 5 + 7) % TILE_COLORS.length];
  return (
    <div style={{ width: side, height: side, background: color, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ width: side / 2, height: side / 2, borderRadius: side, background: dot, display: "flex" }} />
    </div>
  );
}

async function renderHomeOg(lang: Locale): Promise<Response> {
  const t = DICTS[lang];
  const [assets, covers] = await Promise.all([loadAssets(), showcaseImages().catch(() => [] as string[])]);
  const medium = Buffer.from(assets.medium, "base64");
  const extraBold = Buffer.from(assets.extraBold, "base64");
  const lockupSrc = `data:image/svg+xml;base64,${assets.symbol}`;
  const pieces = covers.length >= 4 ? covers : [0, 1, 2, 3, 4, 5];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: THEME.room,
          fontFamily: "DM Sans",
          color: THEME.ink,
        }}
      >
        <div style={{ position: "absolute", left: 64, top: 56, width: 520, display: "flex", flexDirection: "column" }}>
          <img src={lockupSrc} width={HOME_LOCKUP_W} height={HOME_LOCKUP_H} alt="" />

          <div style={{ display: "flex", flexDirection: "column", marginTop: 72, fontSize: 86, fontWeight: 800, letterSpacing: -4, lineHeight: 0.98 }}>
            <span>{t.home.titleLine1}</span>
            <div style={{ display: "flex", color: THEME.inkSoft }}>
              <span>{t.home.titleLine2}</span>
              <span style={{ color: THEME.amber, marginLeft: -5 }}>{t.home.titleEnd}</span>
            </div>
          </div>

          <div style={{ marginTop: 30, fontSize: 28, fontWeight: 500, lineHeight: 1.35, color: THEME.inkSoft, display: "flex" }}>
            {t.home.intro}
          </div>
        </div>

        {pieces.map((piece, i) => {
          const col = i % SHELF.columns;
          const row = Math.floor(i / SHELF.columns);
          const left = SHELF.left + col * (SHELF.side + SHELF.gap);
          const top = SHELF.top + row * (SHELF.side + SHELF.gap + 34);
          return (
            <div key={i} style={{ position: "absolute", left, top, display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", width: SHELF.side, height: SHELF.side, border: `1px solid ${THEME.line}`, background: THEME.card }}>
                {typeof piece === "string" ? (
                  <img src={piece} width={SHELF.side - 2} height={SHELF.side - 2} alt="" style={{ objectFit: "cover" }} />
                ) : (
                  <Tile index={piece} side={SHELF.side - 2} />
                )}
              </div>
              <div style={{ display: "flex", marginTop: 8, fontSize: 16, fontWeight: 500, color: THEME.inkFaint, letterSpacing: 1 }}>
                {String(i + 1).padStart(2, "0")}
              </div>
            </div>
          );
        })}
      </div>
    ),
    {
      ...SIZE,
      headers: { "Cache-Control": CACHE_HEADER },
      fonts: [
        { name: "DM Sans", data: medium, style: "normal", weight: 500 },
        { name: "DM Sans", data: extraBold, style: "normal", weight: 800 },
      ],
    },
  );
}

async function renderBeatbackOg(lang: Locale): Promise<Response> {
  const b = BEATBACK_DICTS[lang];
  const assets = await loadAssets();
  const medium = Buffer.from(assets.medium, "base64");
  const extraBold = Buffer.from(assets.extraBold, "base64");
  const lockupSrc = `data:image/svg+xml;base64,${assets.symbol}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: THEME.room,
          fontFamily: "DM Sans",
          color: THEME.ink,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 64,
            top: 56,
            width: 580,
            display: "flex",
            flexDirection: "column",
          }}
        >
          <img src={lockupSrc} width={BEATBACK_LOCKUP_W} height={BEATBACK_LOCKUP_H} alt="" />

          <div
            style={{
              display: "flex",
              alignItems: "center",
              marginTop: 42,
              padding: "10px 20px",
              borderRadius: 999,
              border: "1px solid rgba(232,161,58,0.45)",
              background: "rgba(232,161,58,0.14)",
              color: THEME.amber,
              fontSize: 20,
              fontWeight: 800,
              letterSpacing: 2,
              textTransform: "uppercase",
              alignSelf: "flex-start",
            }}
          >
            {b.landing.eyebrow}
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              marginTop: 22,
              fontSize: 96,
              fontWeight: 800,
              letterSpacing: -4.5,
              lineHeight: 0.94,
            }}
          >
            <span>beatback</span>
            <div style={{ display: "flex", color: THEME.amber }}>
              <span>2026</span>
              <span style={{ color: THEME.ink }}>.</span>
            </div>
          </div>

          <div
            style={{
              marginTop: 28,
              fontSize: 27,
              fontWeight: 500,
              lineHeight: 1.35,
              color: THEME.inkSoft,
              display: "flex",
            }}
          >
            {b.og.line}
          </div>
        </div>

        <div
          style={{
            position: "absolute",
            right: 54,
            top: 75,
            width: 480,
            height: 480,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <img src={VINYL_SRC} width={480} height={480} alt="" />
        </div>
      </div>
    ),
    {
      ...SIZE,
      headers: { "Cache-Control": CACHE_HEADER },
      fonts: [
        { name: "DM Sans", data: medium, style: "normal", weight: 500 },
        { name: "DM Sans", data: extraBold, style: "normal", weight: 800 },
      ],
    },
  );
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string[] }> },
): Promise<Response> {
  const { slug } = await context.params;

  if (slug.length === 1) {
    return renderHomeOg(resolveLocale(slug[0]));
  }
  if (slug.length === 2 && slug[0] === "beatback") {
    return renderBeatbackOg(resolveLocale(slug[1]));
  }
  return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
}
