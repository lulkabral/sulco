"use client";

import { useEffect, useState } from "react";

type Props = {
  value: number;
  format?: (n: number) => string;
  durationMs?: number;
  className?: string;
};

/**
 * Contador animado com curva ease-out para números protagonistas (ex.: total de LPs).
 * Respeita `prefers-reduced-motion` exibindo o valor final imediatamente quando movimento está reduzido.
 */
export function CountUp({ value, format = String, durationMs = 900, className }: Props) {
  const [shown, setShown] = useState<number>(() => {
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return value;
    }
    return 0;
  });

  useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(Math.round(value * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, durationMs]);

  return <span className={className}>{format(shown)}</span>;
}
