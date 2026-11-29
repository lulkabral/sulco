// Mapa-múndi de pontos do passaporte (cena 6) e as bandeiras dos carimbos (todos os países).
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

/** Faixas horizontais iguais (ou com pesos) numa bandeira 30 × 20. */
const hBands = (colors: readonly string[], weights: readonly number[] = colors.map(() => 1)) => {
  const total = weights.reduce((a, b) => a + b, 0);
  let y = 0;
  return colors
    .map((c, i) => {
      const h = (weights[i] / total) * 20;
      const r = `<rect y="${y.toFixed(2)}" width="30" height="${(h + 0.05).toFixed(2)}" fill="${c}"/>`;
      y += h;
      return r;
    })
    .join("");
};
/** Faixas verticais (ou com pesos) numa bandeira 30 × 20. */
const vBands = (colors: readonly string[], weights: readonly number[] = colors.map(() => 1)) => {
  const total = weights.reduce((a, b) => a + b, 0);
  let x = 0;
  return colors
    .map((c, i) => {
      const w = (weights[i] / total) * 30;
      const r = `<rect x="${x.toFixed(2)}" width="${(w + 0.05).toFixed(2)}" height="20" fill="${c}"/>`;
      x += w;
      return r;
    })
    .join("");
};
/** Cruz nórdica, com borda opcional (Noruega, Islândia). */
const nordic = (bg: string, cross: string, inner?: string) =>
  `<rect width="30" height="20" fill="${bg}"/><path d="M11 0V20M0 10H30" stroke="${cross}" stroke-width="${inner ? 5 : 4}"/>` +
  (inner ? `<path d="M11 0V20M0 10H30" stroke="${inner}" stroke-width="2.4"/>` : "");
const starC = (x: number, y: number, r: number, fill: string) => star(x, y, r).replace('fill="#fff"', `fill="${fill}"`);
/** Listras alternadas (EUA, Porto Rico, Cuba, Grécia, Uruguai). */
const stripes = (n: number, a: string, b: string) =>
  Array.from({ length: n }, (_, i) => `<rect y="${((i * 20) / n).toFixed(2)}" width="30" height="${(20 / n + 0.05).toFixed(2)}" fill="${i % 2 ? b : a}"/>`).join("");

/**
 * Bandeiras desenhadas (30 × 20) de todos os países que o passaporte reconhece, simplificadas
 * para caber no carimbo (emoji de bandeira não aparece igual em todo sistema).
 */
export const FLAG_SVG: Record<CountryCode, string> = {
  BR: `<rect width="30" height="20" fill="#009C3B"/><polygon points="15,2.2 27.6,10 15,17.8 2.4,10" fill="#FFDF00"/><circle cx="15" cy="10" r="4.4" fill="#002776"/><path d="M10.8 9.2 Q15 8 19.2 10.6" stroke="#fff" stroke-width=".7" fill="none"/>`,
  US: `<rect width="30" height="20" fill="#fff"/>${Array.from({ length: 7 }, (_, i) => `<rect y="${((i * 2 * 20) / 13).toFixed(2)}" width="30" height="${(20 / 13).toFixed(2)}" fill="#B22234"/>`).join("")}<rect width="12" height="${((7 * 20) / 13).toFixed(2)}" fill="#3C3B6E"/>${Array.from({ length: 12 }, (_, i) => `<circle cx="${1.6 + (i % 4) * 2.9}" cy="${1.7 + Math.floor(i / 4) * 3.3}" r=".55" fill="#fff"/>`).join("")}`,
  GB: UJ(),
  KR: `<rect width="30" height="20" fill="#fff"/><g transform="translate(15 10) rotate(33.7)"><path d="M-4.6 0A4.6 4.6 0 0 1 4.6 0A2.3 2.3 0 0 1 0 0A2.3 2.3 0 0 0 -4.6 0" fill="#CD2E3A"/><path d="M-4.6 0A2.3 2.3 0 0 0 0 0A2.3 2.3 0 0 1 4.6 0A4.6 4.6 0 0 1 -4.6 0" fill="#0047A0"/></g>${[[-1, -1], [1, 1], [1, -1], [-1, 1]].map(([dx, dy]) => `<g transform="translate(${15 + dx * 9} ${10 + dy * 6}) rotate(${dx * dy > 0 ? 56.3 : -56.3})">${[-1.4, 0, 1.4].map((y) => `<rect x="-2.6" y="${y - 0.45}" width="5.2" height=".9" fill="#000"/>`).join("")}</g>`).join("")}`,
  AU: `<rect width="30" height="20" fill="#012169"/><svg width="15" height="10" viewBox="0 0 30 20">${UJ()}</svg>${star(7.5, 15, 2.2)}${star(22.5, 4, 1.1)}${star(19, 9, 1.1)}${star(26, 8, 1.1)}${star(22.5, 16.5, 1.1)}`,
  JP: `<rect width="30" height="20" fill="#fff"/><circle cx="15" cy="10" r="6" fill="#BC002D"/>`,
  ES: hBands(["#AA151B", "#F1BF00", "#AA151B"], [1, 2, 1]),
  AR: `${hBands(["#74ACDF", "#fff", "#74ACDF"])}<circle cx="15" cy="10" r="2.2" fill="#F6B40E"/>`,
  FR: vBands(["#002395", "#fff", "#ED2939"]),
  SE: nordic("#006AA7", "#FECC00"),
  CA: `${vBands(["#D52B1E", "#fff", "#D52B1E"], [1, 2, 1])}<path d="M15 4.2l1.3 2.6 1.7-.7-.6 3.3 2-1.6.5 1.4 1.8-.3-.8 2.2.9.5-3.6 2.6.3 1.4-3.2-.4V18h-.6v-2.8l-3.2.4.3-1.4-3.6-2.6.9-.5-.8-2.2 1.8.3.5-1.4 2 1.6-.6-3.3 1.7.7z" fill="#D52B1E"/>`,
  CO: hBands(["#FCD116", "#003893", "#CE1126"], [2, 1, 1]),
  MX: `${vBands(["#006847", "#fff", "#CE1126"])}<circle cx="15" cy="10" r="2.4" fill="#8C5A2B"/>`,
  PT: `${vBands(["#006600", "#FF0000"], [2, 3])}<circle cx="12" cy="10" r="3.6" fill="#FFE900"/><circle cx="12" cy="10" r="2.2" fill="#FF0000"/>`,
  DE: hBands(["#000", "#DD0000", "#FFCE00"]),
  IT: vBands(["#009246", "#fff", "#CE2B37"]),
  IE: vBands(["#169B62", "#fff", "#FF883E"]),
  PR: `${stripes(5, "#ED0000", "#fff")}<polygon points="0,0 13,10 0,20" fill="#0050F0"/>${star(4.5, 10, 2.4)}`,
  BE: vBands(["#000", "#FAE042", "#ED2939"]),
  CL: `${hBands(["#fff", "#D52B1E"])}<rect width="10" height="10" fill="#0039A6"/>${star(5, 5, 2.4)}`,
  PE: vBands(["#D91023", "#fff", "#D91023"]),
  UY: `${stripes(9, "#fff", "#0038A8")}<rect width="12" height="11.1" fill="#fff"/><circle cx="6" cy="5.5" r="3" fill="#FCD116"/>`,
  VE: `${hBands(["#FFCC00", "#00247D", "#CF142B"])}${Array.from({ length: 8 }, (_, i) => {
    const a = Math.PI * (0.15 + (i * 0.7) / 7);
    return `<circle cx="${(15 - 4.2 * Math.cos(a)).toFixed(2)}" cy="${(11.6 - 3.6 * Math.sin(a)).toFixed(2)}" r=".55" fill="#fff"/>`;
  }).join("")}`,
  CU: `${stripes(5, "#002A8F", "#fff")}<polygon points="0,0 15,10 0,20" fill="#CF142B"/>${star(5, 10, 2.6)}`,
  IS: nordic("#02529C", "#fff", "#DC1E35"),
  NL: hBands(["#AE1C28", "#fff", "#21468B"]),
  NO: nordic("#BA0C2F", "#fff", "#00205B"),
  FI: nordic("#fff", "#002F6C"),
  DK: nordic("#C8102E", "#fff"),
  NG: vBands(["#008751", "#fff", "#008751"]),
  ZA: `${hBands(["#E03C31", "#001489"])}<path d="M0 0L12 10L0 20M12 10H30" stroke="#fff" stroke-width="6.6" fill="none"/><path d="M0 0L12 10L0 20M12 10H30" stroke="#007749" stroke-width="4" fill="none"/><polygon points="0,3.2 8.4,10 0,16.8" fill="#FFB81C"/><polygon points="0,5 6.2,10 0,15" fill="#000"/>`,
  JM: `<rect width="30" height="20" fill="#009B3A"/><polygon points="0,0 15,10 0,20" fill="#000"/><polygon points="30,0 15,10 30,20" fill="#000"/><path d="M0 0L30 20M30 0L0 20" stroke="#FED100" stroke-width="3"/>`,
  GR: `${stripes(9, "#0D5EAF", "#fff")}<rect width="11.1" height="11.1" fill="#0D5EAF"/><path d="M5.55 0V11.1M0 5.55H11.1" stroke="#fff" stroke-width="2.2"/>`,
  PL: hBands(["#fff", "#DC143C"]),
  RU: hBands(["#fff", "#0039A6", "#D52B1E"]),
  UA: hBands(["#0057B7", "#FFD700"]),
  TW: `<rect width="30" height="20" fill="#FE0000"/><rect width="15" height="10" fill="#000095"/><circle cx="7.5" cy="5" r="2.6" fill="#fff"/>`,
  CN: `<rect width="30" height="20" fill="#EE1C25"/>${starC(5, 5, 3, "#FFFF00")}${starC(10, 2, 1, "#FFFF00")}${starC(12, 4, 1, "#FFFF00")}${starC(12, 7, 1, "#FFFF00")}${starC(10, 9, 1, "#FFFF00")}`,
  NZ: `<rect width="30" height="20" fill="#012169"/><svg width="15" height="10" viewBox="0 0 30 20">${UJ()}</svg>${starC(22.5, 15.5, 1.5, "#C8102E")}${starC(20, 8.5, 1.3, "#C8102E")}${starC(25.5, 7.5, 1.3, "#C8102E")}${starC(22.5, 3.5, 1.1, "#C8102E")}`,
  TR: `<rect width="30" height="20" fill="#E30A17"/><circle cx="11" cy="10" r="5" fill="#fff"/><circle cx="12.3" cy="10" r="4" fill="#E30A17"/>${star(17.2, 10, 1.8)}`,
  IN: `${hBands(["#FF9933", "#fff", "#138808"])}<circle cx="15" cy="10" r="2.3" fill="none" stroke="#000080" stroke-width=".7"/><circle cx="15" cy="10" r=".5" fill="#000080"/>`,
};

/** Posição e forma dos 6 carimbos na página do passaporte: [w, h em cqw; x cqw; y cqh; giro; retangular]. */
export const STAMP_SLOTS: readonly (readonly [number, number, number, number, number, boolean])[] = [
  [23, 23, 1, 0, -8, false],
  [27, 17, 27, 0.2, 5, true],
  [28, 17, 57, 0.8, -4, true],
  [23, 23, 3, 13.4, 9, false],
  [27, 17, 29, 10.8, 3, true],
  [19, 19, 61, 11.2, -12, false],
];
