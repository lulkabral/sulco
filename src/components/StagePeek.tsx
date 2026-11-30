"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useI18n } from "@/i18n/client";
import { stagePeekVisible } from "@/lib/stage-dock";

/** Celular: abaixo do `md` do Tailwind (768 px), onde a prévia fica em cima dos ajustes. */
const PHONE_QUERY = "(max-width: 767px)";
/** Altura da miniatura: 28% da tela, no máximo 220 px. */
const PEEK_SHARE = 0.28;
const PEEK_MAX_PX = 220;
/** Enquanto aparece, a miniatura copia a imagem grande neste ritmo (pega trocas e capas que chegam depois). */
const REFRESH_MS = 600;

/**
 * Mini prévia presa no topo do celular, para a pessoa ver o resultado enquanto mexe nos ajustes.
 * Fica dentro da coluna da imagem: dali acha o canvas que está aparecendo e o palco (`section`).
 * Tocar nela volta para a imagem grande. No computador não aparece (a prévia já fica ao lado).
 */
export function StagePeek() {
  const { t } = useI18n();
  const anchorRef = useRef<HTMLSpanElement>(null);
  const thumbRef = useRef<HTMLCanvasElement>(null);
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  const [visible, setVisible] = useState(false);
  const [size, setSize] = useState({ w: 0, h: 0 });

  /** O canvas que está aparecendo (o Recap troca entre dois para a transição). */
  function activeCanvas(): HTMLCanvasElement | null {
    const column = anchorRef.current?.parentElement;
    if (!column) return null;
    const all = Array.from(column.querySelectorAll("canvas"));
    return all.find((c) => getComputedStyle(c).opacity === "1") ?? all[0] ?? null;
  }

  // Mostra ou esconde conforme a rolagem (no máximo uma conta por quadro).
  useEffect(() => {
    const anchor = anchorRef.current;
    const stage = anchor?.closest("section");
    if (!anchor || !stage) return;
    setPortalTarget(anchor.closest<HTMLElement>('[style*="--accent"]') ?? document.body);
    const phone = window.matchMedia(PHONE_QUERY);
    let frame = 0;
    const check = () => {
      frame = 0;
      const canvas = activeCanvas();
      if (!canvas || !phone.matches) {
        setVisible(false);
        return;
      }
      const h = Math.round(Math.min(window.innerHeight * PEEK_SHARE, PEEK_MAX_PX));
      const w = Math.round((h * canvas.width) / canvas.height);
      setSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
      setVisible(
        stagePeekVisible(canvas.getBoundingClientRect().bottom, stage.getBoundingClientRect().bottom, window.innerHeight),
      );
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    phone.addEventListener("change", schedule);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      phone.removeEventListener("change", schedule);
    };
  }, []);

  // Enquanto aparece, copia a imagem grande para a miniatura (desenho pequeno, custa pouco).
  useEffect(() => {
    if (!visible || size.h === 0) return;
    const copy = () => {
      const source = activeCanvas();
      const thumb = thumbRef.current;
      const ctx = thumb?.getContext("2d");
      if (!source || !thumb || !ctx) return;
      ctx.clearRect(0, 0, thumb.width, thumb.height);
      ctx.drawImage(source, 0, 0, thumb.width, thumb.height);
    };
    copy();
    const id = setInterval(copy, REFRESH_MS);
    return () => clearInterval(id);
  }, [visible, size]);

  function backToImage() {
    const canvas = activeCanvas();
    if (!canvas) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    canvas.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
  }

  // A miniatura é desenhada em 2x para ficar nítida em tela de celular.
  const dpr = 2;

  return (
    <>
      <span ref={anchorRef} hidden />
      {portalTarget &&
        createPortal(
          // Escondida, sai por cima da tela e fica `inert` (sem foco nem leitor de tela).
          <div
            inert={!visible}
            className={
              "fixed inset-x-0 top-0 z-40 flex justify-center border-b border-stage-line bg-stage px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] transition-[transform,box-shadow] duration-200 ease-smooth motion-reduce:transition-none md:hidden " +
              (visible ? "translate-y-0 shadow-[0_12px_32px_rgba(0,0,0,0.35)]" : "-translate-y-full shadow-none")
            }
          >
            <button
              type="button"
              onClick={backToImage}
              aria-label={t.export.backToImage}
              title={t.export.backToImage}
              className="rounded-xl ring-1 ring-white/10 transition duration-200 ease-smooth active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber"
            >
              <canvas
                ref={thumbRef}
                aria-hidden
                width={size.w * dpr}
                height={size.h * dpr}
                style={{ width: size.w, height: size.h }}
                className="block rounded-xl bg-stage-card"
              />
            </button>
          </div>,
          portalTarget,
        )}
    </>
  );
}
