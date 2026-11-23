/* eslint-disable @next/next/no-img-element -- imagem desenhada no servidor (next/og), não é página */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cacheLife } from "next/cache";
import { ImageResponse } from "next/og";
import { DICTS } from "@/i18n";
import { DEFAULT_LOCALE, isLocale } from "@/i18n/config";
import { buildSplatterGeometry } from "@/lib/beatback/vinyl-splatter";
import { THEME } from "@/lib/theme";

// GET /og/beatback/pt, /og/beatback/en, /og/beatback/es:
// Prévia exclusiva (1200 x 630) do Beatback 2026 para X, WhatsApp e redes sociais.
// Sem dados de usuário: sempre segura e rápida com cache de 1 dia na CDN.

const size = { width: 1200, height: 630 };
const LOCKUP_W = Math.round((582 * 56) / 200);
const LOCKUP_H = Math.round((187 * 56) / 200);
const HERO_SWATCHES = ["#E8A13A", "#B83E16", "#3D84FF", "#36D699", "#FF5BB2"] as const;

function dictFor(lang: string) {
  return DICTS[isLocale(lang) ? lang : DEFAULT_LOCALE];
}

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

/** Monta o SVG do Vinil Splatter do Beatback 2026 em base64 (mesma geometria da tela e dos cartões). */
function buildSplatterVinylDataUrl(): string {
  const geo = buildSplatterGeometry("sulco-beatback-2026", HERO_SWATCHES);
  const raysSvg = geo.rays
    .map((r) => {
      const d = `M ${(100 + r.x1 * 96).toFixed(1)} ${(100 + r.y1 * 96).toFixed(1)} Q ${(100 + r.cx1 * 96).toFixed(1)} ${(100 + r.cy1 * 96).toFixed(1)} ${(100 + r.tipX * 96).toFixed(1)} ${(100 + r.tipY * 96).toFixed(1)} Q ${(100 + r.cx2 * 96).toFixed(1)} ${(100 + r.cy2 * 96).toFixed(1)} ${(100 + r.x2 * 96).toFixed(1)} ${(100 + r.y2 * 96).toFixed(1)} Z`;
      return `<path d="${d}" fill="${r.color}" opacity="${r.opacity.toFixed(2)}" />`;
    })
    .join("");
  const specksSvg = geo.specks
    .map((sp) => {
      const cx = (100 + sp.x * 96).toFixed(1);
      const cy = (100 + sp.y * 96).toFixed(1);
      const deg = ((sp.rotationRad * 180) / Math.PI).toFixed(0);
      return `<ellipse cx="${cx}" cy="${cy}" rx="${(sp.rx * 96).toFixed(1)}" ry="${(sp.ry * 96).toFixed(1)}" transform="rotate(${deg} ${cx} ${cy})" fill="${sp.color}" opacity="${sp.opacity.toFixed(2)}" />`;
    })
    .join("");

  const grooves = [44, 52, 60, 68, 76, 84, 91]
    .map((rr) => `<circle cx="100" cy="100" r="${rr}" fill="none" stroke="rgba(255,255,255,0.065)" stroke-width="0.7" />`)
    .join("");

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="480" height="480">`,
    `<defs>`,
    `<clipPath id="disc"><circle cx="100" cy="100" r="96" /></clipPath>`,
    `<radialGradient id="base" cx="50%" cy="50%" r="50%">`,
    `<stop offset="28%" stop-color="#2A241F" />`,
    `<stop offset="68%" stop-color="#1A1613" />`,
    `<stop offset="100%" stop-color="#0E0C0A" />`,
    `</radialGradient>`,
    `</defs>`,
    `<g clip-path="url(#disc)">`,
    `<circle cx="100" cy="100" r="96" fill="url(#base)" />`,
    `<circle cx="100" cy="100" r="96" fill="${geo.baseColor}" opacity="0.24" />`,
    raysSvg,
    specksSvg,
    grooves,
    `<path d="M 100 100 L 165 20 A 96 96 0 0 1 190 62 Z" fill="rgba(255,255,255,0.08)" />`,
    `<path d="M 100 100 L 35 180 A 96 96 0 0 1 10 138 Z" fill="rgba(255,255,255,0.06)" />`,
    `</g>`,
    `<circle cx="100" cy="100" r="95.5" fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="1.5" />`,
    `<circle cx="100" cy="100" r="34" fill="#E8A13A" stroke="#0E0C0A" stroke-width="3" />`,
    `<circle cx="100" cy="100" r="28" fill="none" stroke="rgba(21,18,15,0.22)" stroke-width="0.9" />`,
    `<circle cx="100" cy="100" r="6.5" fill="#15120F" stroke="rgba(255,255,255,0.28)" stroke-width="1" />`,
    `</svg>`,
  ].join("");

  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

const VINYL_SRC = buildSplatterVinylDataUrl();

export async function GET(_request: Request, { params }: RouteContext<"/og/beatback/[lang]">) {
  const t = dictFor((await params).lang);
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
        {/* Coluna editorial à esquerda (canto inferior esquerdo limpo para o selo do X) */}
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
          <img src={lockupSrc} width={LOCKUP_W} height={LOCKUP_H} alt="" />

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
            {t.beatback.landing.eyebrow}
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
            {t.beatback.og.line}
          </div>
        </div>

        {/* Vinil Splatter 2026 à direita */}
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
      ...size,
      headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800" },
      fonts: [
        { name: "DM Sans", data: medium, style: "normal", weight: 500 },
        { name: "DM Sans", data: extraBold, style: "normal", weight: 800 },
      ],
    },
  );
}
