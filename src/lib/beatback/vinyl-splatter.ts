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

// ---------------------------------------------------------------------------------------------
// Vinil prensado do Beatback v20 (drawVinyl do protótipo; receitas em docs/beatback/beatback-vinil.html).
// Cada pelota de cor fica num ponto do disco e, na prensa, vira um leque de riscos até a borda.
// Determinístico: mesma semente e mesmas cores, mesmo disco. O gerador antigo acima continua
// servindo à prévia do link e aos cartões antigos até a etapa 8.
// ---------------------------------------------------------------------------------------------

export type PressedVinylRecipe = {
  /** Cor do vinil e, opcional, a segunda metade ("meio a meio"). */
  base: string;
  base2?: string;
  splitAngle?: number;
  /** Cores das pelotas (as das capas) e o peso de cada uma. */
  colors: readonly string[];
  weights?: readonly number[];
  density?: number;
  size?: number;
  smear?: number;
  sources?: number;
  blots?: number;
  burst?: boolean;
  ring?: boolean;
  sheen?: boolean;
  /** Semente (o username; não aparece no desenho). */
  seed: string;
};

/** O vinil do ano da pessoa: disco creme com as cores das capas (receita "Clássico" do v20). */
export const YEAR_VINYL_RECIPE: Omit<PressedVinylRecipe, "seed" | "colors" | "weights"> = {
  base: "#FFF6E8",
  density: 1.3,
  sheen: true,
};

/** PRNG do protótipo (mulberry32 com semente de texto): mesmo disco em todo lugar. */
export function pressRng(seed: string | number): () => number {
  let a =
    typeof seed === "string"
      ? [...seed].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 2654435761) >>> 0, 1779033703)
      : seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const gauss = (r: () => number) => (r() + r() + r() - 1.5) / 1.5;

/** Escolhe uma cor da lista, pelo peso de cada uma (sem pesos, todas iguais). */
export function pickWeighted(r: () => number, cols: readonly string[], w?: readonly number[]): string {
  if (!w) return cols[Math.floor(r() * cols.length)];
  let t = r() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < cols.length; i++) {
    t -= w[i] ?? 0;
    if (t <= 0) return cols[i];
  }
  return cols[cols.length - 1];
}

type C2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Risco de cor: grosso no primeiro terço e afinando nas pontas, como a massa esticada na prensa. */
function comet(ctx: C2D, cx: number, cy: number, th: number, r0: number, len: number, w: number, col: string, alpha: number) {
  const ux = Math.cos(th);
  const uy = Math.sin(th);
  const nx = -uy;
  const ny = ux;
  const P = (t: number, side: number): [number, number] => {
    const d = r0 + len * t;
    const ww = w * Math.sin((Math.PI * Math.min(1, t / 0.35)) / 2) * (1 - Math.max(0, t - 0.35) / 0.65) ** 0.8;
    return [cx + ux * d + nx * ww * side, cy + uy * d + ny * ww * side];
  };
  ctx.globalAlpha = alpha;
  ctx.fillStyle = col;
  ctx.beginPath();
  for (let i = 0; i <= 8; i++) {
    const [x, y] = P(i / 8, 1);
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  for (let i = 8; i >= 0; i--) {
    const [x, y] = P(i / 8, -1);
    ctx.lineTo(x, y);
  }
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + ux * (r0 + len * 0.3), cy + uy * (r0 + len * 0.3), w * 0.98, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function dot(ctx: C2D, cx: number, cy: number, th: number, d: number, w: number, col: string) {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.ellipse(cx + Math.cos(th) * d, cy + Math.sin(th) * d, w * 1.4, w, th, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Desenha o vinil prensado sem rótulo (o selo entra por cima, em SVG ou no pôster).
 * `R` é o raio em px; o rótulo ocupa 33,5% do raio.
 */
export function drawPressedVinyl(ctx: C2D, cx: number, cy: number, R: number, o: PressedVinylRecipe) {
  const r = pressRng(o.seed);
  const LR = R * 0.335;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.clip();

  // 1. base
  ctx.fillStyle = o.base;
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  if (o.base2) {
    const a = o.splitAngle ?? r() * Math.PI;
    const nx = Math.cos(a + Math.PI / 2);
    const ny = Math.sin(a + Math.PI / 2);
    const ph1 = r() * 6;
    const ph2 = r() * 6;
    ctx.beginPath();
    for (let k = 0; k <= 60; k++) {
      const t = (k / 60 - 0.5) * 2.4 * R;
      const w = Math.sin((t / R) * 3 + ph1) * R * 0.06 + Math.sin((t / R) * 7 + ph2) * R * 0.025;
      const x = cx + Math.cos(a) * t + nx * w;
      const y = cy + Math.sin(a) * t + ny * w;
      if (k) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.lineTo(cx + Math.cos(a) * 1.2 * R + nx * 2 * R, cy + Math.sin(a) * 1.2 * R + ny * 2 * R);
    ctx.lineTo(cx - Math.cos(a) * 1.2 * R + nx * 2 * R, cy - Math.sin(a) * 1.2 * R + ny * 2 * R);
    ctx.closePath();
    ctx.fillStyle = o.base2;
    ctx.fill();
    for (let k = 0; k < 70; k++) {
      const th = a + (r() < 0.5 ? 0 : Math.PI) + gauss(r) * 0.35;
      const r0 = LR * 1.05 + r() * R * 0.5;
      comet(ctx, cx, cy, th, r0, (R - r0) * (0.15 + r() * 0.5), R * (0.004 + r() ** 3 * 0.02), r() < 0.5 ? o.base2 : o.base, 0.9);
    }
  }

  // 2. pelotas
  const density = o.density ?? 1;
  const size = o.size ?? 1;
  const nSrc = o.sources ?? Math.round((14 + r() * 10) * density);
  for (let s = 0; s < nSrc; s++) {
    const col = pickWeighted(r, o.colors, o.weights);
    const th0 = r() * Math.PI * 2;
    const rs = LR * 1.04 + (R * 0.9 - LR * 1.04) * r() ** (o.burst ? 2.4 : 1.2);
    const sz = R * (0.015 + r() ** 2 * 0.07) * size;
    const spread = sz / rs;
    const n = Math.round(12 + r() * 40);
    for (let k = 0; k < n; k++) {
      const th = th0 + gauss(r) * spread;
      const r0 = Math.max(LR * 1.03, rs + gauss(r) * sz * 0.6);
      const len = (R - r0) * (0.08 + r() ** 1.6 * 0.6) * (o.smear ?? 1);
      const w = R * (0.0025 + r() ** 3 * 0.018) * Math.sqrt(size);
      comet(ctx, cx, cy, th, r0, len, w, col, 0.9 + r() * 0.1);
      if (r() < 0.18) dot(ctx, cx, cy, th + gauss(r) * 0.01, r0 + len * (1.05 + r() * 0.2), w * (0.5 + r() * 0.6), col);
    }
  }
  // coroa em volta do rótulo (receita Explosão)
  if (o.ring) {
    for (let k = 0; k < 900; k++) {
      const th = r() * Math.PI * 2;
      const r0 = LR * (1.03 + r() * 0.12);
      const len = (R - r0) * (0.05 + r() ** 2.2 * 0.75);
      comet(ctx, cx, cy, th, r0, len, R * (0.003 + r() ** 3 * 0.016), pickWeighted(r, o.colors, o.weights), 0.95);
    }
  }
  // manchas grandes perto do rótulo
  for (let k = 0; k < (o.blots ?? 3); k++) {
    const col = pickWeighted(r, o.colors, o.weights);
    const th0 = r() * Math.PI * 2;
    for (let j = 0; j < 26; j++) {
      comet(ctx, cx, cy, th0 + gauss(r) * 0.18, LR * (1.02 + r() * 0.25), R * (0.12 + r() * 0.3), R * (0.012 + r() * 0.03), col, 1);
    }
  }
  // respingos soltos
  for (let k = 0; k < Math.round(260 * density); k++) {
    const th = r() * Math.PI * 2;
    const rr = LR + (R - LR) * Math.sqrt(r());
    ctx.fillStyle = pickWeighted(r, o.colors, o.weights);
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.ellipse(cx + Math.cos(th) * rr, cy + Math.sin(th) * rr, R * (0.002 + r() * 0.005), R * (0.0015 + r() * 0.003), th, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 3. sulcos: área lisa perto do rótulo, anéis, intervalos entre faixas e borda
  const g0 = LR * 1.3;
  const g1 = R * 0.965;
  ctx.lineWidth = Math.max(0.6, R * 0.0016);
  for (let rr = g0, k = 0; rr < g1; rr += R * 0.0058, k++) {
    ctx.strokeStyle = k % 2 ? "rgba(0,0,0,.045)" : "rgba(255,255,255,.035)";
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, Math.PI * 2);
    ctx.stroke();
  }
  const gaps = [0.18, 0.37, 0.55, 0.74].map((t) => g0 + (g1 - g0) * (t + gauss(r) * 0.03));
  for (const rr of gaps) {
    ctx.lineWidth = R * 0.004;
    ctx.strokeStyle = "rgba(0,0,0,.09)";
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = R * 0.0015;
    ctx.strokeStyle = "rgba(255,255,255,.07)";
    ctx.beginPath();
    ctx.arc(cx, cy, rr + R * 0.004, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.lineWidth = R * 0.0025;
  ctx.strokeStyle = "rgba(0,0,0,.18)";
  ctx.beginPath();
  ctx.arc(cx, cy, g0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, LR * 1.12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,.06)";
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.arc(cx, cy, R * 0.975, 0, Math.PI * 2, true);
  ctx.fill();

  // 4. reflexo: duas faixas de luz opostas (sutil)
  if (o.sheen && "createConicGradient" in ctx) {
    const cg = ctx.createConicGradient(-Math.PI / 4, cx, cy);
    const L = "rgba(255,255,255,.13)";
    const T = "rgba(255,255,255,0)";
    (
      [
        [0, L],
        [0.06, T],
        [0.44, T],
        [0.5, L],
        [0.56, T],
        [0.94, T],
        [1, L],
      ] as const
    ).forEach(([t, c]) => cg.addColorStop(t, c));
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.arc(cx, cy, LR * 1.12, 0, Math.PI * 2, true);
    ctx.fill();
  }
  ctx.restore();

  // contorno
  ctx.lineWidth = Math.max(1, R * 0.006);
  ctx.strokeStyle = "rgba(0,0,0,.35)";
  ctx.beginPath();
  ctx.arc(cx, cy, R - ctx.lineWidth / 2, 0, Math.PI * 2);
  ctx.stroke();
}
