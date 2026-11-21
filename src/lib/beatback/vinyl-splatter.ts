// Geometria determinística e desenho Canvas 2D do Vinil Splatter / Marmorizado do Beatback 2026.
// Compartilha o mesmo gerador com o componente SVG interativo e a imagem OG para que o disco
// na tela, na prévia e no PNG baixado tenham exatamente a mesma prensagem única.

import { cover, type Ctx } from "@/lib/recap/helpers";

export const VINYL_STYLES = ["splatter", "solid", "black"] as const;
export type VinylStyle = (typeof VINYL_STYLES)[number];

export type SplatterRay = {
  /** Polígono afinado (raios finos de tinta prensada) normalizado em [-1, 1] relativo ao raio 1. */
  x1: number;
  y1: number;
  cx1: number;
  cy1: number;
  tipX: number;
  tipY: number;
  cx2: number;
  cy2: number;
  x2: number;
  y2: number;
  color: string;
  opacity: number;
};

export type SplatterSpeck = {
  /** Gotículas e respingos orgânicos espalhados pelo vinil (normalizados em [-1, 1]). */
  x: number;
  y: number;
  rx: number;
  ry: number;
  rotationRad: number;
  color: string;
  opacity: number;
};

export type SplatterGeometry = {
  baseColor: string;
  rays: SplatterRay[];
  specks: SplatterSpeck[];
};

const FALLBACK_SWATCHES = ["#E8A13A", "#B83E16", "#3D84FF"] as const;

/** PRNG determinístico (FNV-1a + mulberry32): mesmo seed + cores -> mesma prensagem sempre. */
function seededRandom(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Gera estrias radiais afinadas e gotículas finas (estética real de LP splatter prensado)
 * normalizadas em torno de (0, 0) com raio 1.
 */
export function buildSplatterGeometry(seed: string, swatches: readonly string[]): SplatterGeometry {
  const safe = swatches.length > 0 ? swatches : FALLBACK_SWATCHES;
  const baseColor = safe[0];
  const splatterColors = safe.length > 1 ? safe : [baseColor, "#F4EEE6", "#E8A13A"];
  const rand = seededRandom(`${seed}:${safe.join(",")}`);

  const rays: SplatterRay[] = [];
  // 34 feixes radiais finos e irregulares saindo do centro até perto da borda (como tinta derretida na prensa).
  for (let i = 0; i < 34; i++) {
    const angle = (i / 34) * Math.PI * 2 + (rand() - 0.5) * 0.22;
    const baseHalf = 0.014 + rand() * 0.036;
    const midBend = (rand() - 0.5) * 0.055;
    const innerR = 0.34 + rand() * 0.14;
    const midR = 0.58 + rand() * 0.16;
    const outerR = 0.72 + rand() * 0.27;
    const tipOffset = (rand() - 0.5) * 0.03;

    rays.push({
      x1: Math.cos(angle - baseHalf) * innerR,
      y1: Math.sin(angle - baseHalf) * innerR,
      cx1: Math.cos(angle - baseHalf * 0.55 + midBend) * midR,
      cy1: Math.sin(angle - baseHalf * 0.55 + midBend) * midR,
      tipX: Math.cos(angle + tipOffset) * outerR,
      tipY: Math.sin(angle + tipOffset) * outerR,
      cx2: Math.cos(angle + baseHalf * 0.55 + midBend) * midR,
      cy2: Math.sin(angle + baseHalf * 0.55 + midBend) * midR,
      x2: Math.cos(angle + baseHalf) * innerR,
      y2: Math.sin(angle + baseHalf) * innerR,
      color: splatterColors[i % splatterColors.length],
      opacity: 0.55 + rand() * 0.38,
    });
  }

  // 42 respingos e gotículas alongadas na direção radial (evita ovais chapados).
  const specks: SplatterSpeck[] = [];
  for (let i = 0; i < 42; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = 0.4 + rand() * 0.55;
    const elongated = rand() > 0.4;
    specks.push({
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      rx: elongated ? 0.022 + rand() * 0.048 : 0.012 + rand() * 0.022,
      ry: elongated ? 0.008 + rand() * 0.016 : 0.01 + rand() * 0.018,
      rotationRad: angle + (rand() - 0.5) * 0.35,
      color: splatterColors[(i + 1) % splatterColors.length],
      opacity: 0.45 + rand() * 0.45,
    });
  }

  return { baseColor, rays, specks };
}

export type DrawVinylOptions = {
  cx: number;
  cy: number;
  radius: number;
  style: VinylStyle;
  swatches: readonly string[];
  seed: string;
  labelImage: HTMLImageElement | null;
  /** Cor sólida alternativa quando style === "solid" (padrão: swatches[0] ou âmbar). */
  solidColor?: string;
  /** Cor do anel do selo no vinil preto clássico. */
  accent?: string;
  /** Cor do furo central. */
  holeColor?: string;
};

/**
 * Desenha um LP completo no Canvas 2D nos 3 acabamentos do Beatback 2026:
 * - "splatter": vinil fumê translúcido com estrias radiais e gotículas nas cores reais das capas
 * - "solid": vinil colorido liso com sulcos delicados
 * - "black": vinil preto clássico
 */
export function drawBeatbackVinyl(ctx: Ctx, opts: DrawVinylOptions) {
  const { cx, cy, radius: r, style, swatches, seed, labelImage } = opts;
  const accent = opts.accent ?? "#E8A13A";
  const holeColor = opts.holeColor ?? "#15120F";
  const scaleK = ctx.getTransform().a;

  // Sombra suave sob o disco
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.52)";
  ctx.shadowBlur = 38 * scaleK;
  ctx.shadowOffsetY = 18 * scaleK;
  ctx.fillStyle = "#0B0A09";
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  if (style === "splatter") {
    const geo = buildSplatterGeometry(seed, swatches);
    // Base fumê translúcida com leve brilho radial da cor principal: destaca os respingos sem virar marrom.
    const baseGrad = ctx.createRadialGradient(cx, cy, r * 0.28, cx, cy, r);
    baseGrad.addColorStop(0, "#2A241F");
    baseGrad.addColorStop(0.65, "#1A1613");
    baseGrad.addColorStop(1, "#0E0C0A");
    ctx.fillStyle = baseGrad;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    ctx.globalAlpha = 0.24;
    ctx.fillStyle = geo.baseColor;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    for (const ray of geo.rays) {
      ctx.globalAlpha = ray.opacity;
      ctx.fillStyle = ray.color;
      ctx.beginPath();
      ctx.moveTo(cx + ray.x1 * r, cy + ray.y1 * r);
      ctx.quadraticCurveTo(cx + ray.cx1 * r, cy + ray.cy1 * r, cx + ray.tipX * r, cy + ray.tipY * r);
      ctx.quadraticCurveTo(cx + ray.cx2 * r, cy + ray.cy2 * r, cx + ray.x2 * r, cy + ray.y2 * r);
      ctx.closePath();
      ctx.fill();
    }

    for (const sp of geo.specks) {
      ctx.globalAlpha = sp.opacity;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.ellipse(cx + sp.x * r, cy + sp.y * r, sp.rx * r, sp.ry * r, sp.rotationRad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Sulcos finos + brilho especular característico de vinil
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1.25;
    for (let ratio = 0.44; ratio < 0.97; ratio += 0.055) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * ratio, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = r * 0.16;
    for (const start of [-Math.PI * 0.34, Math.PI * 0.66]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.72, start, start + Math.PI * 0.2);
      ctx.stroke();
    }
  } else if (style === "solid") {
    ctx.fillStyle = opts.solidColor ?? swatches[0] ?? accent;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(0,0,0,0.1)";
    ctx.lineWidth = 1.5;
    for (const ratio of [0.52, 0.69, 0.85]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * ratio, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(255,255,255,0.15)";
    ctx.lineWidth = r * 0.15;
    for (const start of [-Math.PI * 0.34, Math.PI * 0.66]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.72, start, start + Math.PI * 0.2);
      ctx.stroke();
    }
  } else {
    // Vinil preto clássico
    ctx.fillStyle = "#0B0A09";
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(255,255,255,0.055)";
    ctx.lineWidth = 1.5;
    const minGroove = r * 0.44;
    for (let rr = minGroove; rr < r - 8; rr += 7) {
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(255,255,255,0.075)";
    ctx.lineWidth = r * 0.18;
    for (const start of [-Math.PI * 0.35, Math.PI * 0.65]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.7, start, start + Math.PI * 0.22);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Borda externa nítida
  ctx.save();
  ctx.strokeStyle = style === "solid" ? "rgba(0,0,0,0.28)" : "rgba(255,255,255,0.16)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1.5, 0, Math.PI * 2);
  ctx.stroke();

  // Selo central com a capa (ou selo âmbar)
  const lr = r * 0.35;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, lr, 0, Math.PI * 2);
  ctx.clip();
  if (labelImage) {
    cover(ctx, labelImage, cx - lr, cy - lr, lr * 2, lr * 2, 0, 0);
  } else {
    ctx.fillStyle = accent;
    ctx.fillRect(cx - lr, cy - lr, lr * 2, lr * 2);
  }
  ctx.restore();

  // Anel ao redor do selo + furo central
  ctx.strokeStyle = style === "black" ? accent : "rgba(15,12,10,0.75)";
  ctx.lineWidth = style === "black" ? 5 : 4;
  ctx.beginPath();
  ctx.arc(cx, cy, lr + 2, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = holeColor;
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(9, r * 0.045), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}
