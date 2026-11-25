// Cartões do Beatback para postar (1620 x 2880, desenhados em 1080 x 1920 lógicos):
// estilo pôster, como o cartão final das retrospectivas dos apps, mas com a cara do sulco.
// Um fundo liso da cor da cena (card-palettes.ts), uma ideia grande por cartão, o vinil e a
// capa juntos, números enormes em DM Sans 800, rótulos em DM Mono e o rodapé do sulco.

import { BEATBACK_DICTS, type BeatbackDict } from "@/i18n/beatback";
import { INTL_LOCALE, type Locale } from "@/i18n/config";
import { formatNumber, formatPlays } from "@/lib/format";
import { cover, fitFontSize, footer, H, hexAlpha, INNER, lines, M, roundRect, text, W, type Ctx } from "@/lib/recap/helpers";
import type { Palette } from "@/lib/recap/palettes";
import type { QuarterId } from "./dates";
import type { BeatbackData } from "./loader";
import type { YearPaletteProfile } from "./stats";
import { drawBeatbackVinyl, type VinylStyle } from "./vinyl-splatter";

export type PosterCardId = "backsleeve" | "stack" | "pressing" | "quarters" | "dna" | "genres";

export type PosterInput = {
  cardId: PosterCardId;
  data: BeatbackData;
  palette: YearPaletteProfile;
  vinylStyle: VinylStyle;
  showUsername: boolean;
  lang: Locale;
  font: string;
  covers: {
    album1: HTMLImageElement | null;
    quarters: Partial<Record<QuarterId, HTMLImageElement | null>>;
    /** Capas dos 5 álbuns mais ouvidos (faixa da contracapa). */
    strip: (HTMLImageElement | null)[];
  };
  /** Cor do vinil colorido do cartão (as cores dos discos do site). */
  vinylColor: string;
};

const SITE_HOST = "sulcofm.com.br";
const VINYL = "#0B0A09";

/** Desenha o cartão `cardId` (o fundo já foi pintado com `p.room`). */
export function drawPosterCard(ctx: Ctx, p: Palette, input: PosterInput): void {
  const { cardId, data, lang, font: f, showUsername } = input;
  const d = BEATBACK_DICTS[lang];
  const locale = INTL_LOCALE[lang];
  const top = `beatback 2026 · ${showUsername ? `@${data.user.username}` : d.export.anonymousEdition}`;
  mono(ctx, f, top, M, 150, p.accent);

  if (cardId === "backsleeve") drawBacksleeve(ctx, p, input, d, locale);
  else if (cardId === "stack") drawStack(ctx, p, input, d);
  else if (cardId === "pressing") drawPressing(ctx, p, input, d);
  else if (cardId === "quarters") drawQuarters(ctx, p, input, d);
  else if (cardId === "dna") drawDna(ctx, p, input, d);
  else drawGenres(ctx, p, input, d);

  footer(ctx, p, f, SITE_HOST);
}

type Dict = BeatbackDict;

/* ------------------------------------------------------------------ peças */

function mono(ctx: Ctx, f: string, value: string, x: number, y: number, color: string, align: CanvasTextAlign = "left") {
  text(ctx, value.toLocaleUpperCase("pt-BR"), x, y, { font: `600 26px ${f}`, color, align, spacing: 4, maxWidth: INNER });
}

/** Título enorme que encolhe até caber; devolve a baseline. */
function big(ctx: Ctx, f: string, value: string, y: number, color: string, max = 150, min = 64, maxWidth = INNER): number {
  const px = fitFontSize(ctx, value, maxWidth, max, min, (n) => `800 ${n}px ${f}`);
  ctx.letterSpacing = `${-px * 0.045}px`;
  text(ctx, value, M, y, { font: `800 ${px}px ${f}`, color, maxWidth });
  ctx.letterSpacing = "0px";
  return y;
}

/** Disco colorido (ou splatter/preto, escolha do usuário) com imagem no rótulo. */
function disc(ctx: Ctx, input: PosterInput, p: Palette, cx: number, cy: number, r: number, label: HTMLImageElement | null) {
  drawBeatbackVinyl(ctx, {
    cx,
    cy,
    radius: r,
    style: input.vinylStyle,
    swatches: input.palette.swatches,
    seed: input.data.user.username,
    labelImage: label,
    solidColor: input.vinylColor,
    accent: p.accent,
    holeColor: p.room,
  });
}

/** Capa de LP com sombra. */
function sleeve(ctx: Ctx, img: HTMLImageElement | null, x: number, y: number, side: number, idx = 0) {
  const k = ctx.getTransform().a;
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.5)";
  ctx.shadowBlur = 40 * k;
  ctx.shadowOffsetY = 18 * k;
  ctx.fillStyle = "#000";
  roundRect(ctx, x, y, side, side, 6);
  ctx.fill();
  ctx.restore();
  cover(ctx, img, x, y, side, side, 6, idx);
}

/** Pílula (rótulo arredondado) com texto; devolve a largura. */
function pill(ctx: Ctx, f: string, value: string, x: number, y: number, bg: string, color: string, px = 32): number {
  ctx.font = `700 ${px}px ${f}`;
  const w = ctx.measureText(value).width + px * 1.3;
  ctx.fillStyle = bg;
  roundRect(ctx, x, y - px * 1.05, w, px * 1.6, px * 0.8);
  ctx.fill();
  text(ctx, value, x + px * 0.65, y, { font: `700 ${px}px ${f}`, color });
  return w;
}

/* ------------------------------------------------------------------ cartões */

/** Contracapa: faixa com as 5 capas, "2026" gigante com o disco atrás e 6 números. */
function drawBacksleeve(ctx: Ctx, p: Palette, input: PosterInput, d: Dict, locale: string) {
  const { data, font: f, covers, lang } = input;
  const side = 168;
  const gap = (INNER - side * 5) / 4;
  covers.strip.slice(0, 5).forEach((img, i) => sleeve(ctx, img, M + i * (side + gap), 220, side, i));

  disc(ctx, input, p, W - 60, 760, 330, covers.album1);
  ctx.letterSpacing = "-22px";
  text(ctx, String(data.year), M - 12, 900, { font: `800 400px ${f}`, color: p.ink });
  ctx.letterSpacing = "0px";

  const arch = d.slides.dna.archetypes[data.equalizer.archetype].name;
  const stats: [string, string][] = [
    [d.story.artistEyebrow, data.topArtists[0]?.name ?? "—"],
    [d.story.albumEyebrow, data.albumOfYear?.album.name ?? data.topAlbums[0]?.name ?? "—"],
    [d.slides.backsleeve.specScrobbles, formatNumber(data.totals.plays, lang)],
    [d.slides.backsleeve.specLps, formatNumber(data.vinylStack.lps, lang)],
    [d.slides.backsleeve.specArchetype, arch],
    [d.slides.backsleeve.specGenre, data.genres?.[0]?.name ?? "—"],
  ];
  const colW = INNER / 2;
  stats.forEach(([k, v], i) => {
    const x = M + (i % 2) * colW;
    const y = 1080 + Math.floor(i / 2) * 210;
    mono(ctx, f, k, x, y, p.accent);
    lines(ctx, v, x, y + 70, { font: `800 52px ${f}`, color: p.ink, maxWidth: colW - 30, maxLines: 2, lineHeight: 56 });
  });
  void locale;
}

/** Pilha de LPs: número gigante, a torre de discos vistos de lado e a comparação. */
function drawStack(ctx: Ctx, p: Palette, input: PosterInput, d: Dict) {
  const { data, font: f, lang } = input;
  const vs = data.vinylStack;
  const layers = Math.max(8, Math.min(22, Math.round(vs.lps / 10) + 8));
  const colors = [p.ink, VINYL, "#E8A13A"];
  for (let i = 0; i < layers; i++) {
    const w = 380 + ((i * 37) % 60);
    const y = 1640 - i * 30;
    ctx.fillStyle = colors[i % 3];
    roundRect(ctx, W - M - 440 + (440 - w) / 2, y, w, 20, 10);
    ctx.fill();
  }
  mono(ctx, f, d.story.stackEyebrow, M, 300, p.ink);
  ctx.letterSpacing = "-20px";
  const n = formatNumber(vs.lps, lang);
  const px = fitFontSize(ctx, n, INNER, 360, 160, (x) => `800 ${x}px ${f}`);
  text(ctx, n, M - 8, 300 + px * 0.92, { font: `800 ${px}px ${f}`, color: p.ink });
  ctx.letterSpacing = "0px";
  mono(ctx, f, d.slides.stack.lpsBare, M, 300 + px + 30, p.ink);
  const y = lines(ctx, d.slides.stack.tiers[vs.tier], M, 300 + px + 130, {
    font: `800 58px ${f}`,
    color: p.ink,
    maxWidth: INNER - 470,
    maxLines: 4,
    lineHeight: 64,
  });
  lines(ctx, `${formatNumber(vs.heightCm, lang)} cm · ${formatNumber(vs.weightKg, lang)} kg`, M, y + 20, {
    font: `500 36px ${f}`,
    color: p.inkSoft,
    maxWidth: INNER - 470,
    maxLines: 2,
    lineHeight: 44,
  });
  lines(ctx, `${formatPlays(data.totals.plays, lang)} · ${formatNumber(data.minutes, lang)} min`, M, 1640, {
    font: `600 34px ${f}`,
    color: p.inkSoft,
    maxWidth: INNER - 470,
    maxLines: 2,
    lineHeight: 42,
  });
}

/** Vinil do Ano: a capa com o disco saindo dela, o nome enorme e os selos. */
function drawPressing(ctx: Ctx, p: Palette, input: PosterInput, d: Dict) {
  const { data, font: f, covers, lang } = input;
  const lead = data.albumOfYear;
  const side = 560;
  const x = M + 10;
  const y = 260;
  disc(ctx, input, p, x + side * 0.5 + 300, y + side / 2, side * 0.47, covers.album1);
  sleeve(ctx, covers.album1, x, y, side);
  mono(ctx, f, d.story.albumEyebrow, M, 1000, p.accent);
  const name = lead?.album.name ?? data.topAlbums[0]?.name ?? "—";
  const nameY = lines(ctx, name, M, 1110, { font: `800 ${name.length > 18 ? 96 : 120}px ${f}`, color: p.ink, maxWidth: INNER, maxLines: 3, lineHeight: name.length > 18 ? 100 : 122 });
  text(ctx, lead?.album.artist ?? "", M, nameY + 10, { font: `700 52px ${f}`, color: p.inkSoft, maxWidth: INNER });
  if (lead) {
    let px = M;
    px += pill(ctx, f, formatPlays(lead.album.playcount, lang), px, nameY + 130, hexAlpha(p.ink.startsWith("#") ? p.ink : "#FFFFFF", 0.14), p.ink) + 16;
    if (lead.fullListens) pill(ctx, f, d.story.albumSpins(formatNumber(lead.fullListens, lang)), px, nameY + 130, p.accent, p.accentInk);
  }
}

/** 4 Fases: linha do tempo com capas redondas e o artista de cada trimestre. */
function drawQuarters(ctx: Ctx, p: Palette, input: PosterInput, d: Dict) {
  const { data, font: f, covers } = input;
  const q = d.slides.quarters;
  lines(ctx, d.story.quartersTitle, M, 340, { font: `800 112px ${f}`, color: p.ink, maxWidth: INNER, maxLines: 2, lineHeight: 112 });
  const list = data.quarters.quarters;
  const r = 88;
  ctx.fillStyle = hexAlpha(p.ink.startsWith("#") ? p.ink : "#FFFFFF", 0.25);
  ctx.fillRect(M + r - 1, 620, 2, 4 * 250 - 120);
  list.forEach((x, i) => {
    const cy = 640 + i * 250;
    ctx.save();
    ctx.beginPath();
    ctx.arc(M + r, cy, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = VINYL;
    ctx.fill();
    ctx.clip();
    const img = covers.quarters[x.id] ?? null;
    if (img) ctx.drawImage(img, M, cy - r, r * 2, r * 2);
    ctx.restore();
    if (x.isPeak) {
      ctx.strokeStyle = p.accent;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(M + r, cy, r + 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    const tx = M + r * 2 + 44;
    mono(ctx, f, q.labels[x.id], tx, cy - 22, p.inkSoft);
    text(ctx, x.topArtist?.name ?? q.noData, tx, cy + 48, { font: `800 64px ${f}`, color: p.ink, maxWidth: INNER - (tx - M) });
    if (x.isPeak) pill(ctx, f, q.peakBadge.toLocaleUpperCase("pt-BR"), tx, cy + 120, p.accent, p.accentInk, 24);
  });
}

/** DNA: o tipo de ouvinte enorme e o equalizador do ano em barras. */
function drawDna(ctx: Ctx, p: Palette, input: PosterInput, d: Dict) {
  const { data, font: f } = input;
  const dna = d.slides.dna;
  const eq = data.equalizer;
  const arch = dna.archetypes[eq.archetype];
  mono(ctx, f, dna.eyebrow.replace(/^\d{2}\s·\s/, ""), M, 300, p.accent);
  const y = lines(ctx, arch.name, M, 430, { font: `800 128px ${f}`, color: p.ink, maxWidth: INNER, maxLines: 3, lineHeight: 126 });
  lines(ctx, arch.line, M, y + 10, { font: `500 42px ${f}`, color: p.inkSoft, maxWidth: INNER, maxLines: 3, lineHeight: 54 });
  const bars = [
    [dna.bars.obsession, eq.bars.obsession],
    [dna.bars.digging, eq.bars.digging],
    [dna.bars.albumFocus, eq.bars.albumFocus],
    [dna.bars.discovery, eq.bars.discovery],
  ] as const;
  const bw = 170;
  const gap = (INNER - bw * 4) / 3;
  const base = 1700;
  const maxH = 640;
  bars.forEach(([label, v], i) => {
    const h = Math.max(70, (Math.min(100, v) / 100) * maxH);
    const x = M + i * (bw + gap);
    // Barra com o topo redondo e a base reta, numa forma só (sem sobrepor transparências).
    ctx.fillStyle = i === 0 ? p.accent : p.ink;
    ctx.globalAlpha = i === 0 ? 1 : 0.85;
    const rr = Math.min(bw / 2, h);
    ctx.beginPath();
    ctx.moveTo(x, base);
    ctx.lineTo(x, base - h + rr);
    ctx.arc(x + bw / 2, base - h + rr, bw / 2, Math.PI, 0);
    ctx.lineTo(x + bw, base);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    text(ctx, String(Math.round(v)), x + bw / 2, base - h - 24, { font: `800 46px ${f}`, color: p.ink, align: "center" });
    mono(ctx, f, label, x + bw / 2, base + 52, p.inkSoft, "center");
  });
}

/** Gêneros: o gênero do ano repetido em fileiras (cheia e contorno) e os seguintes em pílulas. */
function drawGenres(ctx: Ctx, p: Palette, input: PosterInput, d: Dict) {
  const { data, font: f } = input;
  const list = data.genres ?? [];
  const topName = (list[0]?.name ?? "—").toLowerCase();
  const row = `${topName} · `.repeat(6);
  const px = 150;
  ctx.save();
  ctx.font = `800 ${px}px ${f}`;
  ctx.letterSpacing = `${-px * 0.05}px`;
  for (let r = 0; r < 6; r++) {
    const y = 330 + r * 150;
    const x = M - ((r * 137) % 420);
    if (r % 2) {
      ctx.strokeStyle = hexAlpha(p.accent.startsWith("#") ? p.accent : "#000000", 0.55);
      ctx.lineWidth = 3;
      ctx.strokeText(row, x, y);
    } else {
      ctx.fillStyle = hexAlpha(p.accent.startsWith("#") ? p.accent : "#000000", r === 2 ? 1 : 0.32);
      ctx.fillText(row, x, y);
    }
  }
  ctx.restore();
  mono(ctx, f, d.story.genresEyebrow, M, 1300, p.ink);
  big(ctx, f, topName, 1460, p.ink, 220, 90);
  if (list.length > 1) {
    mono(ctx, f, d.story.genresNext, M, 1570, p.inkSoft);
    let x = M;
    let y = 1660;
    for (const g of list.slice(1, 5)) {
      ctx.font = `700 36px ${f}`;
      const w = ctx.measureText(g.name).width + 36 * 1.3;
      if (x + w > M + INNER) {
        x = M;
        y += 70;
      }
      x += pill(ctx, f, g.name.toLowerCase(), x, y, p.accent, p.accentInk, 36) + 14;
    }
  }
}

export { H, W };
