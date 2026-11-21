"use client";

import { useId, useMemo } from "react";
import { buildSplatterGeometry } from "@/lib/beatback/vinyl-splatter";
import { VINYL_GROOVES, VINYL_SHEEN } from "@/lib/vinyl-color";

type Props = {
  /** Paleta de 1 a 5 cores em hex puxadas das capas reais do usuário. */
  swatches: readonly string[];
  /** Texto fixo (ex.: username) para gerar um padrão único e determinístico de splatter. */
  seed: string;
  /** Capa opcional no selo central do disco. */
  centerCoverUrl?: string | null;
  /** Gira o vinil suavemente (respeita prefers-reduced-motion). */
  spinning?: boolean;
  /** Classes de tamanho (ex.: "size-44"). */
  className?: string;
};

/**
 * Vinil Splatter / Marmorizado único do Beatback 2026.
 * Usa a mesma geometria determinística de `vinyl-splatter.ts` para bater exatamente com o PNG baixado.
 */
export function SplatterVinyl({ swatches, seed, centerCoverUrl, spinning = true, className = "size-44" }: Props) {
  const clipId = useId();
  const gradId = useId();
  const swatchKey = swatches.join(",");

  const geo = useMemo(() => {
    const list = swatchKey ? swatchKey.split(",") : [];
    return buildSplatterGeometry(seed, list);
  }, [seed, swatchKey]);

  return (
    <div
      aria-hidden
      className={`relative shrink-0 rounded-full shadow-2xl shadow-black/60 ring-1 ring-white/15 ${
        spinning ? "motion-safe:animate-spin-slow" : ""
      } ${className}`}
    >
      <svg viewBox="0 0 200 200" className="h-full w-full rounded-full">
        <defs>
          <clipPath id={clipId}>
            <circle cx="100" cy="100" r="99" />
          </clipPath>
          <radialGradient id={gradId} cx="50%" cy="50%" r="50%">
            <stop offset="28%" stopColor="#2A241F" />
            <stop offset="68%" stopColor="#1A1613" />
            <stop offset="100%" stopColor="#0E0C0A" />
          </radialGradient>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <circle cx="100" cy="100" r="100" fill={`url(#${gradId})`} />
          <circle cx="100" cy="100" r="100" fill={geo.baseColor} opacity="0.24" />
          {geo.rays.map((ray, idx) => {
            const d = `M ${(100 + ray.x1 * 100).toFixed(1)} ${(100 + ray.y1 * 100).toFixed(1)} Q ${(100 + ray.cx1 * 100).toFixed(1)} ${(100 + ray.cy1 * 100).toFixed(1)} ${(100 + ray.tipX * 100).toFixed(1)} ${(100 + ray.tipY * 100).toFixed(1)} Q ${(100 + ray.cx2 * 100).toFixed(1)} ${(100 + ray.cy2 * 100).toFixed(1)} ${(100 + ray.x2 * 100).toFixed(1)} ${(100 + ray.y2 * 100).toFixed(1)} Z`;
            return <path key={`r-${idx}`} d={d} fill={ray.color} opacity={ray.opacity} />;
          })}
          {geo.specks.map((sp, idx) => {
            const cx = (100 + sp.x * 100).toFixed(1);
            const cy = (100 + sp.y * 100).toFixed(1);
            const deg = ((sp.rotationRad * 180) / Math.PI).toFixed(0);
            return (
              <ellipse
                key={`s-${idx}`}
                cx={cx}
                cy={cy}
                rx={(sp.rx * 100).toFixed(1)}
                ry={(sp.ry * 100).toFixed(1)}
                transform={`rotate(${deg} ${cx} ${cy})`}
                fill={sp.color}
                opacity={sp.opacity}
              />
            );
          })}
        </g>
      </svg>

      {/* Sulcos e brilho especular de LP */}
      <div className="pointer-events-none absolute inset-0 rounded-full" style={{ background: VINYL_GROOVES }} />
      <div className="pointer-events-none absolute inset-0 rounded-full" style={{ background: VINYL_SHEEN }} />

      {/* Selo central com a capa do álbum nº 1 (ou selo âmbar clássico) + furo */}
      <div className="absolute inset-[32%] overflow-hidden rounded-full border-2 border-[#0E0C0A] bg-amber shadow-inner">
        {centerCoverUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={centerCoverUrl} alt="" className="h-full w-full object-cover" />
        )}
        <div className="absolute inset-[38%] rounded-full bg-vinyl ring-1 ring-white/25" />
      </div>
    </div>
  );
}
