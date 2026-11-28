"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { useBeatbackI18n } from "@/i18n/beatback/client";
import type { BeatbackProgress } from "@/lib/beatback/loader";
import { drawPressedVinyl, YEAR_VINYL_RECIPE } from "@/lib/beatback/vinyl-splatter";
import { BB } from "@/lib/beatback/story-themes";
import { dmMono } from "./player/fonts";
import "./entrance.css";

export function BeatbackLoading({ username, progress }: { username: string; progress: BeatbackProgress }) {
  const { b, href } = useBeatbackI18n();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pct = Math.max(0, Math.min(100, progress.pct));
  const phase = progress.step === "charts" ? 0 : progress.step === "moments" ? 2 : 1;

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, 700, 700);
    drawPressedVinyl(ctx, 350, 350, 315, {
      ...YEAR_VINYL_RECIPE,
      seed: "beatback-loading",
      colors: [BB.rosa, BB.cobalto, BB.turquesa, BB.ambar, BB.tomate, BB.lilas],
      sources: Math.max(1, Math.round(pct / 4)),
    });
    ctx.beginPath();
    ctx.arc(350, 350, 93, 0, Math.PI * 2);
    ctx.fillStyle = BB.rosa;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(350, 350, 12, 0, Math.PI * 2);
    ctx.fillStyle = BB.preto;
    ctx.fill();
  }, [pct]);

  return (
    <div className={`bb-entry ${dmMono.variable}`}>
      <section className="load" aria-labelledby="beatback-loading-title">
        <header><Link href={href("/beatback")}>beatback 2026</Link><Link href={href("/beatback")}>{b.empty.tryAnother}</Link></header>
        <div className="load-main">
          <div className="pressing"><canvas ref={canvasRef} width={700} height={700} aria-hidden="true" /></div>
          <div>
            <span className="mono">@{username} · 2026</span>
            <h2 id="beatback-loading-title">{b.entrance.loadTitle}<br />{b.entrance.loadTitle2}</h2>
            <p role="status" aria-live="polite">{b.loading.steps[progress.step]}</p>
            <div className="progress"><span>{b.entrance.progress}</span><strong aria-hidden="true">{pct}%</strong></div>
            <div className="bar" role="progressbar" aria-label={b.entrance.progress} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${pct}%` }} /></div>
            <ol className="phases">{b.entrance.phases.map((label, i) => <li key={label} className={i <= phase ? "active" : undefined}>{label}</li>)}</ol>
            <p className="load-foot">{b.entrance.wait}</p>
          </div>
        </div>
      </section>
    </div>
  );
}
