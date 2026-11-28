// Mapa-múndi de pontos do passaporte (cena 6) e as bandeiras dos carimbos.
// A malha usa os retângulos aproximados de continente do protótipo v20 (LAND). O plano pede, no
// site, uma malha gerada de um GeoJSON simplificado no build: fica pendente (precisa da fonte).

import type { CountryCode } from "./countries";

/** [lon mín, lon máx, lat mín, lat máx] de cada bloco de terra. */
const LAND: readonly (readonly [number, number, number, number])[] = [
  [-165, -140, 55, 70], [-140, -60, 48, 70], [-125, -68, 28, 48], [-112, -84, 15, 28], [-92, -77, 7, 15],
  [-55, -20, 60, 82], [-82, -50, -2, 11], [-80, -35, -20, -2], [-74, -48, -40, -20], [-74, -64, -55, -40],
  [-10, 40, 36, 58], [5, 30, 56, 70], [-8, 2, 50, 58], [-17, 50, 5, 35], [10, 50, -35, 5], [44, 50, -25, -13],
  [40, 140, 40, 70], [60, 180, 60, 75], [40, 90, 10, 40], [90, 122, 18, 40], [125, 130, 34, 38], [130, 145, 32, 42],
  [95, 140, -10, 5], [113, 153, -38, -12], [166, 178, -46, -36],
];

const isLand = (lo: number, la: number) => LAND.some(([a, b, c, d]) => lo >= a && lo <= b && la >= c && la <= d);

/** Projeção simples do protótipo: x = lon + 180, y = 90 − lat (viewBox 0 6 360 150). */
export const mapX = (lon: number) => lon + 180;
export const mapY = (lat: number) => 90 - lat;

/** Os pontos de terra, de 5 em 5 graus. */
export const WORLD_DOTS: readonly (readonly [number, number])[] = (() => {
  const out: [number, number][] = [];
  for (let la = 85; la > -60; la -= 5) for (let lo = -177.5; lo < 180; lo += 5) if (isLand(lo, la)) out.push([mapX(lo), mapY(la)]);
  return out;
})();

/** Centro aproximado de cada país que o passaporte reconhece: [lon, lat]. */
export const COUNTRY_CENTER: Record<CountryCode, readonly [number, number]> = {
  BR: [-50, -12], US: [-98, 39], GB: [-2, 53], ES: [-4, 40], AR: [-64, -34], KR: [127, 36], JP: [139, 36],
  FR: [2, 46], SE: [16, 62], CA: [-100, 58], AU: [134, -25], CO: [-74, 4], MX: [-102, 23], PT: [-8, 39.5],
  DE: [10, 51], IT: [12.5, 42.5], IE: [-8, 53], PR: [-66.5, 18.2], BE: [4.5, 50.6], CL: [-71, -33], PE: [-75, -10],
  UY: [-56, -33], VE: [-66, 7], CU: [-79, 21.5], IS: [-19, 65], NL: [5.3, 52.2], NO: [9, 61], FI: [26, 63],
  DK: [10, 56], NG: [8, 9.5], ZA: [24, -29], JM: [-77.3, 18.1], GR: [22, 39], PL: [19, 52], RU: [60, 58],
  UA: [31, 49], TW: [121, 23.7], CN: [104, 35], NZ: [172, -41], TR: [35, 39], IN: [79, 22],
};

/** Rota tracejada da casa até um país: curva quadrática que sobe acima dos dois pontos. */
export function routePath(home: readonly [number, number], to: readonly [number, number]): string {
  const [hx, hy] = [mapX(home[0]), mapY(home[1])];
  const [x, y] = [mapX(to[0]), mapY(to[1])];
  const mx = (hx + x) / 2;
  const my = Math.min(hy, y) - 34 - Math.abs(x - hx) * 0.12;
  return `M${hx} ${hy} Q${mx.toFixed(0)} ${my.toFixed(0)} ${x} ${y}`;
}

const UJ = (w = 30, h = 20) =>
  `<rect width="${w}" height="${h}" fill="#012169"/><path d="M0 0L${w} ${h}M${w} 0L0 ${h}" stroke="#fff" stroke-width="${h * 0.2}"/><path d="M0 0L${w} ${h}M${w} 0L0 ${h}" stroke="#C8102E" stroke-width="${h * 0.08}"/><path d="M${w / 2} 0V${h}M0 ${h / 2}H${w}" stroke="#fff" stroke-width="${h * 0.3}"/><path d="M${w / 2} 0V${h}M0 ${h / 2}H${w}" stroke="#C8102E" stroke-width="${h * 0.18}"/>`;
const star = (x: number, y: number, r: number) =>
  `<polygon fill="#fff" points="${Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const q = i % 2 ? r * 0.45 : r;
    return `${(x + q * Math.cos(a)).toFixed(2)},${(y + q * Math.sin(a)).toFixed(2)}`;
  }).join(" ")}"/>`;

/**
 * Bandeiras desenhadas (30 × 20) dos países do protótipo. Os outros países saem no carimbo sem
 * bandeira, como no protótipo (emoji de bandeira não aparece igual em todo sistema).
 */
export const FLAG_SVG: Partial<Record<CountryCode, string>> = {
  BR: `<rect width="30" height="20" fill="#009C3B"/><polygon points="15,2.2 27.6,10 15,17.8 2.4,10" fill="#FFDF00"/><circle cx="15" cy="10" r="4.4" fill="#002776"/><path d="M10.8 9.2 Q15 8 19.2 10.6" stroke="#fff" stroke-width=".7" fill="none"/>`,
  US: `<rect width="30" height="20" fill="#fff"/>${Array.from({ length: 7 }, (_, i) => `<rect y="${((i * 2 * 20) / 13).toFixed(2)}" width="30" height="${(20 / 13).toFixed(2)}" fill="#B22234"/>`).join("")}<rect width="12" height="${((7 * 20) / 13).toFixed(2)}" fill="#3C3B6E"/>${Array.from({ length: 12 }, (_, i) => `<circle cx="${1.6 + (i % 4) * 2.9}" cy="${1.7 + Math.floor(i / 4) * 3.3}" r=".55" fill="#fff"/>`).join("")}`,
  GB: UJ(),
  KR: `<rect width="30" height="20" fill="#fff"/><g transform="translate(15 10) rotate(33.7)"><path d="M-4.6 0A4.6 4.6 0 0 1 4.6 0A2.3 2.3 0 0 1 0 0A2.3 2.3 0 0 0 -4.6 0" fill="#CD2E3A"/><path d="M-4.6 0A2.3 2.3 0 0 0 0 0A2.3 2.3 0 0 1 4.6 0A4.6 4.6 0 0 1 -4.6 0" fill="#0047A0"/></g>${[[-1, -1], [1, 1], [1, -1], [-1, 1]].map(([dx, dy]) => `<g transform="translate(${15 + dx * 9} ${10 + dy * 6}) rotate(${dx * dy > 0 ? 56.3 : -56.3})">${[-1.4, 0, 1.4].map((y) => `<rect x="-2.6" y="${y - 0.45}" width="5.2" height=".9" fill="#000"/>`).join("")}</g>`).join("")}`,
  AU: `<rect width="30" height="20" fill="#012169"/><svg width="15" height="10" viewBox="0 0 30 20">${UJ()}</svg>${star(7.5, 15, 2.2)}${star(22.5, 4, 1.1)}${star(19, 9, 1.1)}${star(26, 8, 1.1)}${star(22.5, 16.5, 1.1)}`,
  JP: `<rect width="30" height="20" fill="#fff"/><circle cx="15" cy="10" r="6" fill="#BC002D"/>`,
};

/** Posição e forma dos 6 carimbos na página do passaporte: [w, h em cqw; x cqw; y cqh; giro; retangular]. */
export const STAMP_SLOTS: readonly (readonly [number, number, number, number, number, boolean])[] = [
  [23, 23, 1, 0, -8, false],
  [26, 15, 28, 0.4, 5, true],
  [28, 15, 58, 1, -4, true],
  [23, 23, 3, 13.6, 9, false],
  [25, 14, 30, 10.2, 3, true],
  [16, 16, 63, 10.8, -12, false],
];
