import { buildSplatterGeometry } from "./vinyl-splatter";

const HERO_SWATCHES = ["#E8A13A", "#B83E16", "#3D84FF", "#36D699", "#FF5BB2"] as const;

/** Monta o SVG do Vinil Splatter do Beatback 2026 em base64 (usado na prévia OG). */
export function buildSplatterVinylDataUrl(): string {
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
