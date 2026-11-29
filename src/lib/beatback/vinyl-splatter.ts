// Vinis do Beatback 2026: a geometria splatter da prévia do link (og-vinyl.ts) e o vinil
// prensado das cenas e do pôster (drawPressedVinyl), ambos determinísticos pela semente.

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

// ---------------------------------------------------------------------------------------------
// Vinil prensado do Beatback v20 (drawVinyl do protótipo; receitas em docs/beatback/beatback-vinil.html).
// Cada pelota de cor fica num ponto do disco e, na prensa, vira um leque de riscos até a borda.
// Determinístico: mesma semente e mesmas cores, mesmo disco. A geometria acima serve à prévia
// do link (og-vinyl.ts).
// ---------------------------------------------------------------------------------------------

export type VinylPattern =
  | "splatter"
  | "starburst"
  | "colorInColor"
  | "rimBurst"
  | "halfAndHalf"
  | "galaxy";

export const VINYL_PATTERNS: readonly VinylPattern[] = [
  "splatter",
  "starburst",
  "colorInColor",
  "rimBurst",
  "halfAndHalf",
  "galaxy",
];

export type PressedVinylRecipe = {
  /** Cor do vinil e, opcional, a segunda metade ("meio a meio"). */
  base: string;
  base2?: string;
  splitAngle?: number;
  /** Padrão de prensagem colecionador (quando omitido, usa splatter progressivo). */
  pattern?: VinylPattern;
  /** Paleta curada: [principal, contraste/profundidade, tom suave de sangria]. */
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
  /** Semente (número de prensagem; determinística). */
  seed: string;
};

/** Receita base usada no carregamento progressivo (mantém o enchimento gradual por `sources`). */
export const YEAR_VINYL_RECIPE: Omit<PressedVinylRecipe, "seed" | "colors" | "weights"> = {
  base: "#F5F1E9",
  density: 1.25,
  sheen: true,
};

/** Cores colecionadoras de reserva quando todas as capas são P&B ou sem cor. */
const COLLECTOR_HEROES = [
  "#B91C32", // carmesim profundo (After Hours / Nosferatu)
  "#1E50E2", // cobalto elétrico
  "#C92A76", // magenta vinho
  "#137E7E", // petróleo/turquesa profundo
  "#6C35D4", // violeta editorial
  "#C94B24", // terracota queimada
] as const;

function hexToHsl(hex: string): { h: number; s: number; l: number } | null {
  const clean = hex.trim().replace(/^#/, "");
  const full = clean.length === 3 ? [...clean].map((c) => c + c).join("") : clean;
  if (!/^[0-9a-f]{6}$/i.test(full)) return null;
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return { h, s, l };
}

function hslToHex(h: number, s: number, l: number): string {
  const hh = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hh < 60) [r, g, b] = [c, x, 0];
  else if (hh < 120) [r, g, b] = [x, c, 0];
  else if (hh < 180) [r, g, b] = [0, c, x];
  else if (hh < 240) [r, g, b] = [0, x, c];
  else if (hh < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const byte = (v: number) => Math.round(Math.min(1, Math.max(0, v + m)) * 255).toString(16).padStart(2, "0");
  return `#${byte(r)}${byte(g)}${byte(b)}`;
}

function hueDiff(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

/** Refina um tom cru de capa para pigmento editorial de vinil (rico e profundo, nunca neon ou barro). */
function refinePigment(h: number, s: number, l: number): { h: number; s: number; l: number; hex: string } {
  const isYellowish = h >= 44 && h <= 78;
  const targetS = isYellowish ? Math.min(0.76, Math.max(0.52, s * 1.15)) : Math.min(0.82, Math.max(0.54, s * 1.25 + 0.12));
  const targetL = isYellowish ? Math.min(0.44, Math.max(0.3, l * 0.65 + 0.1)) : Math.min(0.48, Math.max(0.28, l * 0.68 + 0.12));
  return { h, s: targetS, l: targetL, hex: hslToHex(h, targetS, targetL) };
}

/**
 * Curadoria editorial de 3 tons harmônicos (`[principal, profundidade/par, sangria suave]`)
 * a partir das capas do ano. Evita a mistura caótica de 6 cores brigando no mesmo disco.
 */
export function enhanceVinylColors(rawColors: readonly string[], seed: string): string[] {
  const r = pressRng(`pal:${seed}`);
  const parsed: { h: number; s: number; l: number }[] = [];
  let hasDarkMono = false;

  for (const raw of rawColors) {
    const hsl = hexToHsl(raw);
    if (!hsl) continue;
    if (hsl.l > 0.86 && hsl.s < 0.25) continue;
    if (hsl.s < 0.12) {
      if (hsl.l < 0.55) hasDarkMono = true;
      continue;
    }
    parsed.push(hsl);
  }

  // Perfil 100% P&B ou sem cores: ou vinil P&B minimalista ou 1 cor colecionadora + obsidiana.
  if (parsed.length === 0) {
    if (hasDarkMono && r() < 0.35) {
      return ["#18171C", "#4E4B52", "#B5B0AA"];
    }
    const heroHex = COLLECTOR_HEROES[Math.floor(r() * COLLECTOR_HEROES.length)];
    const hero = hexToHsl(heroHex) ?? { h: 350, s: 0.74, l: 0.42 };
    const deep = hslToHex((hero.h - 10 + 360) % 360, Math.min(0.62, hero.s * 0.75), 0.16);
    const soft = hslToHex((hero.h + 8) % 360, Math.min(0.75, hero.s * 0.85), 0.62);
    return [heroHex, deep, soft];
  }

  // 1) Cor principal: prioriza a primeira capa realmente cromática do top do usuário.
  const firstChromatic = parsed.find((c) => c.s >= 0.22) ?? parsed[0];
  const primary = refinePigment(firstChromatic.h, firstChromatic.s, firstChromatic.l);

  // 2) Segunda cor: procura uma capa harmoniosa (análoga 18°–68° ou profundidade elegante).
  const analogous = parsed.find((c) => {
    const d = hueDiff(c.h, primary.h);
    return d >= 18 && d <= 68 && c.s >= 0.2;
  });

  let secondaryHex: string;
  if (analogous) {
    const refined = refinePigment(analogous.h, analogous.s, analogous.l);
    secondaryHex = hslToHex(refined.h, Math.min(0.78, refined.s), Math.min(0.32, refined.l * 0.76));
  } else if (hasDarkMono) {
    secondaryHex = "#1A191F";
  } else {
    secondaryHex = hslToHex((primary.h - 14 + 360) % 360, Math.min(0.68, primary.s * 0.8), 0.18);
  }

  // 3) Terceiro tom: sangria translúcida mais clara da própria cor principal (efeito massa derretida).
  const softHex = hslToHex((primary.h + 10) % 360, Math.min(0.76, primary.s * 0.88), Math.min(0.68, primary.l + 0.2));

  return [primary.hex, secondaryHex, softHex];
}

/** Escolhe determinísticamente 1 dos 6 padrões de vinil colecionador pela semente da prensagem. */
export function chooseVinylPattern(seed: string): VinylPattern {
  const r = pressRng(`pat:${seed}`);
  return VINYL_PATTERNS[Math.floor(r() * VINYL_PATTERNS.length)];
}

/** Monta a receita completa do vinil do ano da pessoa (paleta curada + padrão colecionador único). */
export function yearVinylRecipe(rawColors: readonly string[], seed: string): PressedVinylRecipe {
  const colors = enhanceVinylColors(rawColors, seed);
  const pattern = chooseVinylPattern(seed);
  const base = pattern === "rimBurst" || pattern === "starburst" ? "#F7F5F1" : "#F5F0E7";
  return {
    base,
    pattern,
    colors,
    seed,
    sheen: true,
  };
}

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

/** Mistura uma cor hex com branco para gerar base perolada suave. */
function tintWithPearl(hex: string, amount: number): string {
  const hsl = hexToHsl(hex);
  if (!hsl) return "#F5F1E9";
  return hslToHex(hsl.h, hsl.s * amount * 0.8, 0.96 - amount * 0.14);
}

/** Base perolada translúcida (muito mais realista que fundo chapado). */
function drawPearlBase(ctx: C2D, cx: number, cy: number, R: number, base: string) {
  ctx.fillStyle = base;
  ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  if ("createRadialGradient" in ctx) {
    const g = ctx.createRadialGradient(cx, cy, R * 0.25, cx, cy, R);
    g.addColorStop(0, "rgba(255,255,255,0.45)");
    g.addColorStop(0.68, "rgba(255,255,255,0.08)");
    g.addColorStop(1, "rgba(20,18,16,0.09)");
    ctx.fillStyle = g;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
  }
}

/** Mancha aquarelada suave (radial gradient sem borda dura). */
function softCloud(ctx: C2D, x: number, y: number, rad: number, col: string, alpha: number) {
  if (typeof ctx.createRadialGradient !== "function") {
    ctx.globalAlpha = alpha * 0.5;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, rad * 0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    return;
  }
  const g = ctx.createRadialGradient(x, y, rad * 0.05, x, y, rad);
  g.addColorStop(0, col);
  g.addColorStop(0.55, col);
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, rad, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

/**
 * Estria orgânica de vinil derretido: corpo curvo que afina no início e incha numa gota
 * arredondada na ponta externa (como splatter real sob prensa quente).
 */
function moltenStreak(
  ctx: C2D,
  cx: number,
  cy: number,
  th: number,
  r0: number,
  len: number,
  w: number,
  bend: number,
  col: string,
  alpha: number,
  headBulb = 1.15,
) {
  const ux = Math.cos(th);
  const uy = Math.sin(th);
  const nx = -uy;
  const ny = ux;
  const steps = 10;
  const pt = (t: number, side: number): [number, number] => {
    const d = r0 + len * t;
    const curve = Math.sin(t * Math.PI) * bend;
    const profile = t < 0.78 ? 0.25 + 0.75 * Math.sin((t / 0.78) * (Math.PI / 2)) : Math.cos(((t - 0.78) / 0.22) * (Math.PI / 2));
    const ww = w * Math.max(0.08, profile);
    return [cx + ux * d + nx * (curve + ww * side), cy + uy * d + ny * (curve + ww * side)];
  };
  ctx.globalAlpha = alpha;
  ctx.fillStyle = col;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const [x, y] = pt(i / steps, 1);
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  for (let i = steps; i >= 0; i--) {
    const [x, y] = pt(i / steps, -1);
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  if (headBulb > 0) {
    const tipD = r0 + len * 0.88;
    const tipCurve = Math.sin(0.88 * Math.PI) * bend;
    ctx.beginPath();
    ctx.ellipse(
      cx + ux * tipD + nx * tipCurve,
      cy + uy * tipD + ny * tipCurve,
      w * headBulb * 1.18,
      w * headBulb * 0.88,
      th,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Risco clássico usado no carregamento progressivo. */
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

function dot(ctx: C2D, cx: number, cy: number, th: number, d: number, w: number, col: string, alpha = 0.9) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.ellipse(cx + Math.cos(th) * d, cy + Math.sin(th) * d, w * 1.35, w * 0.95, th, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

/** 1 · Splatter orgânico translúcido (After Hours / Cream-Red): gotas derretidas em 360°. */
function drawSplatterPattern(ctx: C2D, cx: number, cy: number, R: number, LR: number, cols: readonly string[], r: () => number) {
  const [primary, deep, soft] = [cols[0], cols[1] ?? cols[0], cols[2] ?? cols[0]];

  const bleedN = 76;
  for (let i = 0; i < bleedN; i++) {
    const th = ((i + r() * 0.85) / bleedN) * Math.PI * 2;
    const r0 = LR * (0.98 + r() * 0.14);
    const len = (R - r0) * (0.45 + r() * 0.54);
    const w = R * (0.01 + r() * 0.018);
    moltenStreak(ctx, cx, cy, th, r0, len, w, gauss(r) * R * 0.025, soft, 0.22 + r() * 0.14, 1.35);
  }

  const mainN = 110;
  for (let i = 0; i < mainN; i++) {
    const th = ((i + r() * 0.9) / mainN) * Math.PI * 2;
    const startFrac = r() ** 1.4;
    const r0 = LR * 1.02 + (R * 0.42 - LR) * startFrac;
    const len = (R - r0) * (0.28 + r() ** 0.9 * 0.68);
    const w = R * (0.006 + r() ** 1.6 * 0.015);
    const bend = gauss(r) * R * 0.022;
    const col = r() < 0.24 ? deep : primary;
    moltenStreak(ctx, cx, cy, th, r0, len, w * 1.45, bend, soft, 0.28, 1.25);
    moltenStreak(ctx, cx, cy, th, r0, len, w, bend, col, 0.82 + r() * 0.14, 1.18);
    if (r() < 0.55) {
      const tipD = Math.min(R * 0.97, r0 + len * (0.96 + r() * 0.12));
      dot(ctx, cx, cy, th + gauss(r) * 0.02, tipD, w * (0.9 + r() * 0.8), col, 0.88);
    }
  }

  for (let i = 0; i < 90; i++) {
    const th = r() * Math.PI * 2;
    const d = LR * 1.15 + (R * 0.96 - LR * 1.15) * r() ** 0.7;
    const w = R * (0.004 + r() * 0.01);
    const col = r() < 0.28 ? deep : primary;
    dot(ctx, cx, cy, th, d, w * 1.4, soft, 0.26);
    dot(ctx, cx, cy, th, d, w, col, 0.84);
  }
}

/** 2 · Starburst radial limpo (Nosferatu / Penas P&B): feixes longos dramáticos com respiro. */
function drawStarburstPattern(ctx: C2D, cx: number, cy: number, R: number, LR: number, cols: readonly string[], r: () => number) {
  const [primary, deep, soft] = [cols[0], cols[1] ?? cols[0], cols[2] ?? cols[0]];

  const plumeN = 44;
  for (let i = 0; i < plumeN; i++) {
    const th = ((i + r() * 0.72) / plumeN) * Math.PI * 2;
    const r0 = LR * 0.96;
    const len = (R - r0) * (0.58 + r() * 0.44);
    const w = R * (0.014 + r() * 0.022);
    moltenStreak(ctx, cx, cy, th, r0, len, w, gauss(r) * R * 0.018, soft, 0.24 + r() * 0.14, 0.9);
  }

  const rayN = 52;
  for (let i = 0; i < rayN; i++) {
    const th = ((i + r() * 0.78) / rayN) * Math.PI * 2;
    const fromCenter = r() < 0.72;
    const r0 = fromCenter ? LR * (0.97 + r() * 0.1) : LR * 1.35 + r() * R * 0.3;
    const len = (R - r0) * (fromCenter ? 0.48 + r() * 0.54 : 0.45 + r() * 0.55);
    const w = R * (0.007 + r() ** 1.5 * 0.017);
    const col = r() < 0.34 ? deep : primary;
    moltenStreak(ctx, cx, cy, th, r0, len, w * 1.4, gauss(r) * R * 0.012, soft, 0.26, 0.8);
    moltenStreak(ctx, cx, cy, th, r0, len, w, gauss(r) * R * 0.01, col, 0.86 + r() * 0.12, 1.05);
  }

  for (let i = 0; i < 42; i++) {
    const th = ((i + r() * 0.8) / 42) * Math.PI * 2;
    const d = LR * 1.4 + (R * 0.95 - LR * 1.4) * r() ** 0.75;
    const w = R * (0.006 + r() * 0.012);
    const col = r() < 0.4 ? deep : primary;
    dot(ctx, cx, cy, th, d, w * 1.5, soft, 0.22);
    dot(ctx, cx, cy, th, d, w, col, 0.9);
  }
}

/** 3 · Cor-em-cor marmorizado (Lizzy McAlpine): poça orgânica central + anel creme + borda marmorizada. */
function drawColorInColorPattern(ctx: C2D, cx: number, cy: number, R: number, LR: number, cols: readonly string[], r: () => number) {
  const [primary, deep, soft] = [cols[0], cols[1] ?? cols[0], cols[2] ?? cols[0]];

  const rimPts = 96;
  const ph1 = r() * 6;
  const ph2 = r() * 6;
  const ph3 = r() * 6;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, R * 1.02, 0, Math.PI * 2);
  for (let i = rimPts; i >= 0; i--) {
    const a = (i / rimPts) * Math.PI * 2;
    const wave =
      Math.sin(a * 5 + ph1) * R * 0.045 +
      Math.sin(a * 11 + ph2) * R * 0.022 +
      Math.cos(a * 17 + ph3) * R * 0.012;
    const rr = R * 0.87 + wave;
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr;
    if (i === rimPts) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = soft;
  ctx.globalAlpha = 0.42;
  ctx.fill("evenodd");
  ctx.restore();

  for (let i = 0; i < 36; i++) {
    const th = ((i + r() * 0.7) / 36) * Math.PI * 2;
    const bx = cx + Math.cos(th) * R * (0.94 + r() * 0.06);
    const by = cy + Math.sin(th) * R * (0.94 + r() * 0.06);
    softCloud(ctx, bx, by, R * (0.12 + r() * 0.1), i % 3 === 0 ? deep : primary, 0.48);
  }

  const blobPts = 120;
  const b1 = r() * 6;
  const b2 = r() * 6;
  const b3 = r() * 6;
  const drawBlob = (radiusMul: number, col: string, alpha: number) => {
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i <= blobPts; i++) {
      const a = (i / blobPts) * Math.PI * 2;
      const w =
        Math.sin(a * 6 + b1) * R * 0.055 +
        Math.cos(a * 13 + b2) * R * 0.028 +
        Math.sin(a * 21 + b3) * R * 0.014;
      const rr = R * radiusMul + w;
      const x = cx + Math.cos(a) * rr;
      const y = cy + Math.sin(a) * rr;
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.closePath();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = col;
    ctx.fill();
    ctx.restore();
  };
  drawBlob(0.73, soft, 0.36);
  drawBlob(0.68, primary, 0.82);
  drawBlob(0.58, deep, 0.72);

  for (let i = 0; i < 42; i++) {
    const th = ((i + r() * 0.8) / 42) * Math.PI * 2;
    const dist = LR * 1.1 + r() * R * 0.34;
    softCloud(ctx, cx + Math.cos(th) * dist, cy + Math.sin(th) * dist, R * (0.09 + r() * 0.1), i % 2 ? primary : deep, 0.38);
  }
  for (let i = 0; i < 46; i++) {
    const th = ((i + r() * 0.8) / 46) * Math.PI * 2;
    const r0 = R * (0.56 + r() * 0.1);
    const len = (R - r0) * (0.35 + r() * 0.65);
    const col = i % 3 === 0 ? deep : primary;
    moltenStreak(ctx, cx, cy, th, r0, len, R * (0.01 + r() * 0.018), gauss(r) * R * 0.03, soft, 0.32, 0.7);
    moltenStreak(ctx, cx, cy, th, r0, len * 0.88, R * (0.005 + r() * 0.01), gauss(r) * R * 0.025, col, 0.65, 0.55);
  }
  for (let i = 0; i < 18; i++) {
    const th = ((i + r() * 0.8) / 18) * Math.PI * 2;
    const r0 = R * (0.62 + r() * 0.06);
    moltenStreak(ctx, cx, cy, th, r0, R * (0.14 + r() * 0.1), R * (0.012 + r() * 0.014), gauss(r) * R * 0.02, "#F7F3EB", 0.5, 0.6);
  }
}

/** 4 · Anel nebuloso colorido na borda + explosão escura central (Blue Rim + Black Burst). */
function drawRimBurstPattern(ctx: C2D, cx: number, cy: number, R: number, LR: number, cols: readonly string[], r: () => number) {
  const [primary, deep, soft] = [cols[0], cols[1] ?? "#18171C", cols[2] ?? cols[0]];

  const cloudN = 34;
  for (let i = 0; i < cloudN; i++) {
    const th = ((i + r() * 0.75) / cloudN) * Math.PI * 2;
    const dist = R * (0.87 + r() * 0.15);
    const rad = R * (0.16 + r() * 0.15);
    softCloud(ctx, cx + Math.cos(th) * dist, cy + Math.sin(th) * dist, rad, i % 3 === 0 ? soft : primary, 0.44 + r() * 0.18);
  }
  for (let i = 0; i < 24; i++) {
    const th = ((i + r() * 0.8) / 24) * Math.PI * 2;
    const dist = R * (0.94 + r() * 0.08);
    softCloud(ctx, cx + Math.cos(th) * dist, cy + Math.sin(th) * dist, R * (0.11 + r() * 0.09), primary, 0.55);
  }

  const burstInk = "#19181F";
  const mistN = 56;
  for (let i = 0; i < mistN; i++) {
    const th = ((i + r() * 0.8) / mistN) * Math.PI * 2;
    const r0 = LR * 0.96;
    const len = (R - r0) * (0.3 + r() ** 1.3 * 0.58);
    moltenStreak(ctx, cx, cy, th, r0, len, R * (0.009 + r() * 0.012), gauss(r) * R * 0.012, deep, 0.22 + r() * 0.14, 0.65);
  }
  const spikeN = 64;
  for (let i = 0; i < spikeN; i++) {
    const th = ((i + r() * 0.82) / spikeN) * Math.PI * 2;
    const r0 = LR * (0.97 + r() * 0.08);
    const len = (R - r0) * (0.24 + r() ** 1.45 * 0.72);
    const w = R * (0.0035 + r() ** 1.8 * 0.011);
    moltenStreak(ctx, cx, cy, th, r0, len, w, gauss(r) * R * 0.009, i % 4 === 0 ? deep : burstInk, 0.84 + r() * 0.12, 0.85);
    if (r() < 0.35) {
      const tipD = Math.min(R * 0.96, r0 + len * (1.02 + r() * 0.08));
      dot(ctx, cx, cy, th, tipD, w * 1.1, burstInk, 0.85);
    }
  }
}

/** 5 · Meio-a-meio orgânico com costura derretida e respingos sutis. */
function drawHalfAndHalfPattern(ctx: C2D, cx: number, cy: number, R: number, LR: number, cols: readonly string[], r: () => number) {
  const [primary, deep, soft] = [cols[0], cols[1] ?? cols[0], cols[2] ?? cols[0]];
  const a = r() * Math.PI;
  const nx = Math.cos(a + Math.PI / 2);
  const ny = Math.sin(a + Math.PI / 2);
  const ph1 = r() * 6;
  const ph2 = r() * 6;

  ctx.save();
  ctx.beginPath();
  for (let k = 0; k <= 72; k++) {
    const t = (k / 72 - 0.5) * 2.4 * R;
    const w = Math.sin((t / R) * 3.2 + ph1) * R * 0.065 + Math.sin((t / R) * 7.5 + ph2) * R * 0.025;
    const x = cx + Math.cos(a) * t + nx * w;
    const y = cy + Math.sin(a) * t + ny * w;
    if (k) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.lineTo(cx + Math.cos(a) * 1.25 * R + nx * 2.2 * R, cy + Math.sin(a) * 1.25 * R + ny * 2.2 * R);
  ctx.lineTo(cx - Math.cos(a) * 1.25 * R + nx * 2.2 * R, cy - Math.sin(a) * 1.25 * R + ny * 2.2 * R);
  ctx.closePath();
  ctx.fillStyle = primary;
  ctx.fill();
  ctx.clip();

  for (let i = 0; i < 16; i++) {
    const th = r() * Math.PI * 2;
    const dist = LR * 0.8 + r() * R * 0.85;
    softCloud(ctx, cx + Math.cos(th) * dist, cy + Math.sin(th) * dist, R * (0.25 + r() * 0.25), i % 2 ? deep : soft, 0.36);
  }
  ctx.restore();

  for (let k = 0; k < 56; k++) {
    const side = k % 2 === 0 ? 0 : Math.PI;
    const th = a + side + gauss(r) * 0.36;
    const r0 = LR * 1.02 + r() * R * 0.42;
    const len = (R - r0) * (0.28 + r() * 0.62);
    const w = R * (0.005 + r() ** 1.8 * 0.015);
    const col = k % 3 === 0 ? "#F5F0E7" : k % 3 === 1 ? primary : deep;
    moltenStreak(ctx, cx, cy, th, r0, len, w, gauss(r) * R * 0.02, col, 0.78, 0.9);
  }
  for (let k = 0; k < 44; k++) {
    const th = a - Math.PI / 2 + (r() - 0.5) * Math.PI * 0.85;
    const r0 = LR * (1.04 + r() * 0.35);
    const len = (R - r0) * (0.2 + r() * 0.55);
    const col = k % 3 === 0 ? deep : primary;
    moltenStreak(ctx, cx, cy, th, r0, len, R * (0.004 + r() * 0.008), gauss(r) * R * 0.015, col, 0.65, 1.05);
  }
}

/** 6 · Mármore translúcido / névoa aquarelada (Smoke & Marble LP). */
function drawGalaxyPattern(ctx: C2D, cx: number, cy: number, R: number, LR: number, cols: readonly string[], r: () => number) {
  const [primary, deep, soft] = [cols[0], cols[1] ?? cols[0], cols[2] ?? cols[0]];

  drawPearlBase(ctx, cx, cy, R, tintWithPearl(primary, 0.55));

  const cloudN = 26;
  for (let i = 0; i < cloudN; i++) {
    const th = ((i + r() * 0.7) / cloudN) * Math.PI * 2;
    const dist = LR * 1.05 + (R * 0.92 - LR) * (0.2 + 0.8 * ((i % 4) / 3)) * (0.75 + r() * 0.35);
    const rad = R * (0.24 + r() * 0.24);
    const col = i % 3 === 0 ? deep : i % 3 === 1 ? primary : soft;
    softCloud(ctx, cx + Math.cos(th) * dist, cy + Math.sin(th) * dist, rad, col, 0.3 + r() * 0.18);
  }

  ctx.save();
  ctx.lineCap = "round";
  for (let i = 0; i < 48; i++) {
    const a0 = r() * Math.PI * 2;
    const span = 0.45 + r() * 1.15;
    const rr = LR * 1.12 + r() * (R * 0.94 - LR * 1.12);
    const col = i % 4 === 0 ? "#FFF9F0" : i % 4 === 1 ? deep : i % 4 === 2 ? primary : soft;
    ctx.strokeStyle = col;
    ctx.globalAlpha = col === "#FFF9F0" ? 0.34 : 0.24 + r() * 0.18;
    ctx.lineWidth = R * (0.016 + r() * 0.042);
    ctx.beginPath();
    ctx.arc(cx, cy, rr, a0, a0 + span);
    ctx.stroke();
  }
  ctx.restore();

  for (let i = 0; i < 36; i++) {
    const th = ((i + r() * 0.8) / 36) * Math.PI * 2;
    const len = (R - LR) * (0.32 + r() * 0.56);
    moltenStreak(ctx, cx, cy, th, LR * 0.98, len, R * (0.008 + r() * 0.016), gauss(r) * R * 0.035, i % 2 ? deep : primary, 0.36, 0.7);
  }
  ctx.globalAlpha = 1;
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

  // 1. base perolada translúcida
  drawPearlBase(ctx, cx, cy, R, o.base);

  // 2. padrão de prensagem
  if (o.pattern === "splatter") {
    drawSplatterPattern(ctx, cx, cy, R, LR, o.colors, r);
  } else if (o.pattern === "starburst") {
    drawStarburstPattern(ctx, cx, cy, R, LR, o.colors, r);
  } else if (o.pattern === "colorInColor") {
    drawColorInColorPattern(ctx, cx, cy, R, LR, o.colors, r);
  } else if (o.pattern === "rimBurst") {
    drawRimBurstPattern(ctx, cx, cy, R, LR, o.colors, r);
  } else if (o.pattern === "halfAndHalf") {
    drawHalfAndHalfPattern(ctx, cx, cy, R, LR, o.colors, r);
  } else if (o.pattern === "galaxy") {
    drawGalaxyPattern(ctx, cx, cy, R, LR, o.colors, r);
  } else {
    // Modo progressivo legado (ex.: BeatbackLoading aumentando `sources` de 1 a 25)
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
    }
    const density = o.density ?? 1;
    const size = o.size ?? 1;
    const nSrc = o.sources ?? Math.round((14 + r() * 8) * density);
    for (let s = 0; s < nSrc; s++) {
      const col = pickWeighted(r, o.colors, o.weights);
      const th0 = ((s + r() * 0.85) / Math.max(1, nSrc)) * Math.PI * 2;
      const rs = LR * 1.04 + (R * 0.82 - LR * 1.04) * r() ** (o.burst ? 2.4 : 1.2);
      const sz = R * (0.018 + r() ** 2 * 0.065) * size;
      const spread = sz / rs;
      const n = Math.round(12 + r() * 32);
      for (let k = 0; k < n; k++) {
        const th = th0 + gauss(r) * spread;
        const r0 = Math.max(LR * 1.03, rs + gauss(r) * sz * 0.55);
        const len = (R - r0) * (0.14 + r() ** 1.4 * 0.62) * (o.smear ?? 1);
        const w = R * (0.003 + r() ** 2.6 * 0.017) * Math.sqrt(size);
        comet(ctx, cx, cy, th, r0, len, w, col, 0.88 + r() * 0.1);
        if (r() < 0.18) dot(ctx, cx, cy, th + gauss(r) * 0.01, r0 + len * (1.05 + r() * 0.2), w * (0.5 + r() * 0.6), col);
      }
    }
    for (let k = 0; k < Math.round(180 * density); k++) {
      const th = r() * Math.PI * 2;
      const rr = LR + (R - LR) * Math.sqrt(r());
      dot(ctx, cx, cy, th, rr, R * (0.002 + r() * 0.0045), pickWeighted(r, o.colors, o.weights), 0.82);
    }
  }
  ctx.globalAlpha = 1;

  // 3. sulcos: área lisa perto do rótulo, anéis, intervalos entre faixas e borda
  const g0 = LR * 1.3;
  const g1 = R * 0.965;
  ctx.lineWidth = Math.max(0.6, R * 0.0016);
  for (let rr = g0, k = 0; rr < g1; rr += R * 0.0058, k++) {
    ctx.strokeStyle = k % 2 ? "rgba(0,0,0,.048)" : "rgba(255,255,255,.04)";
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, Math.PI * 2);
    ctx.stroke();
  }
  const gaps = [0.18, 0.37, 0.55, 0.74].map((t) => g0 + (g1 - g0) * (t + gauss(r) * 0.03));
  for (const rr of gaps) {
    ctx.lineWidth = R * 0.004;
    ctx.strokeStyle = "rgba(0,0,0,.095)";
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = R * 0.0015;
    ctx.strokeStyle = "rgba(255,255,255,.08)";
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
  ctx.fillStyle = "rgba(255,255,255,.08)";
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.arc(cx, cy, R * 0.975, 0, Math.PI * 2, true);
  ctx.fill();

  // 4. reflexo de estúdio: duas faixas de luz opostas
  if (o.sheen && "createConicGradient" in ctx) {
    const cg = ctx.createConicGradient(-Math.PI / 4, cx, cy);
    const L = "rgba(255,255,255,.17)";
    const T = "rgba(255,255,255,0)";
    (
      [
        [0, L],
        [0.065, T],
        [0.435, T],
        [0.5, L],
        [0.565, T],
        [0.935, T],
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
