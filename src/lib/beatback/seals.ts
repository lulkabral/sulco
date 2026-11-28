// Os 13 selos do Beatback 2026 (protótipo v20, SEALS e sealLabel(); PLANO-BEATBACK.md, seção 9).
// Aqui ficam só o visual (cores e ícone) e o desenho do rótulo em SVG. Os nomes e frases estão no
// dicionário (`b.seals`); a regra de qual selo é o da pessoa entra na etapa 7.

import { SEAL_ICONS, type SealIconId } from "./seal-icons";
import { BB } from "./story-themes";

export type SealStyle = {
  id: string;
  icon: SealIconId;
  /** Vinil, rótulo, tinta do rótulo e destaque da ilustração. */
  v: string;
  l: string;
  k: string;
  a: string;
  /** Tinta e destaque do ícone, quando diferem do rótulo. */
  ik?: string;
  ia?: string;
  vdark?: boolean;
};

const { cobalto, rosa, ambar, tomate, turquesa, lilas, creme, preto } = BB;

/** Na ordem de prioridade: o selo da pessoa é o primeiro cuja regra vale; sem nenhuma, onívoro. */
export const SEAL_STYLES = [
  { id: "cult", icon: "cult", v: preto, vdark: true, l: rosa, k: preto, a: creme },
  { id: "underground", icon: "underground", v: preto, vdark: true, l: lilas, k: preto, a: rosa },
  { id: "ufanista", icon: "ufanista", v: cobalto, l: ambar, k: preto, a: creme, ia: cobalto },
  { id: "gringo", icon: "gringo", v: preto, vdark: true, l: cobalto, k: creme, a: ambar },
  { id: "hispanico", icon: "latino", v: tomate, vdark: true, l: ambar, k: preto, a: creme, ik: tomate },
  { id: "clubber", icon: "clubber", v: rosa, l: preto, k: turquesa, a: rosa, ik: creme },
  { id: "oldschool", icon: "oldschool", v: preto, vdark: true, l: tomate, k: creme, a: ambar },
  { id: "antenado", icon: "antenado", v: turquesa, l: preto, k: rosa, a: rosa, ik: creme },
  { id: "monogamico", icon: "monogamico", v: preto, vdark: true, l: rosa, k: preto, a: rosa },
  { id: "onivoro", icon: "onivoro", v: "#26211d", vdark: true, l: creme, k: preto, a: ambar, ik: preto },
  { id: "riscado", icon: "riscado", v: preto, vdark: true, l: ambar, k: preto, a: ambar },
  { id: "corujao", icon: "corujao", v: preto, vdark: true, l: ambar, k: preto, a: creme },
  { id: "maratonista", icon: "maratonista", v: tomate, vdark: true, l: preto, k: ambar, a: rosa },
] as const satisfies readonly SealStyle[];

export type SealId = (typeof SEAL_STYLES)[number]["id"];

export function sealStyle(id: SealId): SealStyle {
  return SEAL_STYLES.find((s) => s.id === id) ?? SEAL_STYLES[0];
}

/** Posição do selo no catálogo (1 a 13), para o "Nº 01/13" do rótulo. */
export function sealNumber(id: SealId): number {
  return SEAL_STYLES.findIndex((s) => s.id === id) + 1;
}

const XML: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
/** Escapa texto para dentro de SVG (o dado do selo pode trazer nome de artista). */
export function escapeXml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => XML[c]);
}

export type SealLabelText = {
  /** Nome do selo, em minúsculas ("cult"). */
  name: string;
  /** O dado em arco embaixo ("4.312 ouvintes"). */
  data: string;
  /** Catálogo em arco em cima ("beatback 2026 · nº 01/13"). */
  catalog: string;
  /** Descrição para leitor de tela. */
  aria: string;
};

/** Tamanho da fonte do nome do selo: encolhe com nomes longos, no máximo 21. */
export const sealNameSize = (name: string) => Math.min(21, 112 / (Math.max(1, [...name].length) * 0.56));

/** DM Mono tem avanço de 0,6 em. Reserva as pontas do semicírculo para o texto em arco. */
export function sealArcStyle(text: string, size: number, radius: number) {
  const length = [...text.toUpperCase()].length;
  const width = length * size * 0.6 + Math.max(0, length - 1) * 1.4;
  const scale = Math.min(1, (Math.PI * radius - 12) / Math.max(1, width));
  return { size: size * scale, spacing: 1.4 * scale };
}

/**
 * O rótulo do selo em SVG (o círculo de papel, sem o vinil): catálogo em arco em cima, ícone, furo,
 * nome e o dado em arco embaixo. String pura, para a tela e para o pôster em canvas.
 * `uid` precisa ser único na página (vira id dos arcos).
 */
export function sealLabelSvg(style: SealStyle, text: SealLabelText, uid: string): string {
  const id = uid.replace(/[^a-zA-Z0-9_-]/g, "");
  const fs = sealNameSize(text.name);
  const top = sealArcStyle(text.catalog, 7.4, 54);
  const bottom = sealArcStyle(text.data, 7.8, 60);
  const icon = SEAL_ICONS[style.icon](style.ik ?? style.k, style.ia ?? style.a, `${id}i`);
  return `<svg class="seal-svg" viewBox="-69 -69 138 138" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${escapeXml(text.aria)}"><defs><path id="${id}t" d="M-54 0 A54 54 0 0 1 54 0"/><path id="${id}b" d="M-60 0 A60 60 0 0 0 60 0"/></defs><circle r="68" fill="${style.l}"/><circle r="63.5" fill="none" stroke="${style.k}" stroke-width=".9" opacity=".45"/><text font-family="DM Mono,monospace" font-size="${top.size.toFixed(3)}" letter-spacing="${top.spacing.toFixed(3)}" fill="${style.k}" text-anchor="middle"><textPath href="#${id}t" startOffset="50%">${escapeXml(text.catalog.toUpperCase())}</textPath></text><g transform="translate(0 -21) scale(.56)">${icon}</g><circle r="2.6" fill="${BB.preto}"/><text y="26" text-anchor="middle" font-family="DM Sans,sans-serif" font-weight="800" font-size="${fs.toFixed(1)}" letter-spacing="-.9" fill="${style.k}">${escapeXml(text.name)}</text><text font-family="DM Mono,monospace" font-size="${bottom.size.toFixed(3)}" letter-spacing="${bottom.spacing.toFixed(3)}" fill="${style.k}" text-anchor="middle"><textPath href="#${id}b" startOffset="50%">${escapeXml(text.data.toUpperCase())}</textPath></text></svg>`;
}
