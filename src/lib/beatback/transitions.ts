// Transições do Beatback 2026 (protótipo v20, função run(); docs/beatback/PLANO-BEATBACK.md, seção 7).
// Tudo nasce do disco. Saída coreografada: o texto da cena velha sobe e some, depois vem o gesto,
// por fim a cena nova entra. Web Animations API numa camada FX acima das cenas, só transform e
// opacity. Cada função devolve quando os tempos da cena nova começam (`start`, negativo, em ms)
// e quando limpar a cena velha e a camada FX (`end`).

import { BB, type SceneTheme } from "./story-themes";

export type TransitionKind =
  | "disc"
  | "match"
  | "mergulho"
  | "giro"
  | "risca"
  | "voo"
  | "sulco"
  | "push"
  | "braco"
  | "capa"
  | "tinta"
  | "label";

/** Capa usada no "capa desliza": a imagem do álbum nº 1 ou, sem ela, a cor e uma marca. */
export type SlideCover = { bg: string; accent?: string; mark?: string; image?: string | null };

export type TransitionSpec = {
  kind: TransitionKind;
  /** `push`: -1 volta (desliza para a direita). */
  dir?: 1 | -1;
  /** `push` contínuo: o objeto `[data-share=key]` atravessa de uma cena para a outra. */
  share?: string;
  /** `voo`: texto da esteira ("voo bb2026 · próximo destino: gêneros"). */
  text?: string;
  /** `capa`: a capa que desliza. */
  cover?: SlideCover;
};

export type TransitionTiming = { start: number; end: number };

export type TransitionContext = {
  phone: HTMLElement;
  fx: HTMLElement;
  old: HTMLElement;
  next: HTMLElement;
  /** Tema da cena nova e da velha. */
  theme: SceneTheme;
  prevTheme: SceneTheme;
  /** Onde foi o toque, em % da tela (o `sulco` nasce dali). */
  x: number;
  y: number;
  /** Timers abertos pela transição (o player limpa se a pessoa trocar de cena no meio). */
  timers: ReturnType<typeof setTimeout>[];
};

/** Curvas: principal, entrada e saída. */
export const EZ = "cubic-bezier(.76,0,.24,1)";
export const EOUT = "cubic-bezier(.16,1,.3,1)";
export const EIN = "cubic-bezier(.55,0,.8,.2)";

/** Seletor do alvo da transição na cena velha (o rótulo, o selo, o furo ou o disco). */
export const TARGET = "[data-tr]";

const NO_TRANSITION: TransitionTiming = { start: -250, end: 0 };

function later(ctx: TransitionContext, ms: number, fn: () => void) {
  ctx.timers.push(setTimeout(fn, ms));
}

/** Uma peça da camada FX, posicionada em px dentro do celular. */
function mkFX(fx: HTMLElement, css: Partial<CSSStyleDeclaration>): HTMLDivElement {
  const d = document.createElement("div");
  d.style.position = "absolute";
  Object.assign(d.style, css);
  fx.appendChild(d);
  return d;
}

const px = (n: number) => `${n}px`;
const flatBg = (t: SceneTheme) => t.flat ?? t.bg;

/** Círculos que crescem a partir de um ponto, cada um numa cor, até cobrir a tela. */
function circles(ctx: TransitionContext, cx: number, cy: number, d0: number | number[], cols: string[], dur: number) {
  const p = ctx.phone.getBoundingClientRect();
  const far = Math.hypot(Math.max(cx, p.width - cx), Math.max(cy, p.height - cy)) * 2 + 8;
  return cols.map((background, k) => {
    const d = Array.isArray(d0) ? d0[k] : d0;
    const c = mkFX(ctx.fx, {
      left: px(cx - far / 2),
      top: px(cy - far / 2),
      width: px(far),
      height: px(far),
      borderRadius: "50%",
      background,
      willChange: "transform",
      transform: `scale(${d / far})`,
    });
    c.animate([{ transform: `scale(${d / far})` }, { transform: "scale(1)" }], {
      duration: dur - k * 60,
      delay: k * 60,
      easing: EZ,
      fill: "forwards",
    });
    return c;
  });
}

/** Anéis concêntricos a partir do toque (ondas do sulco). */
function ripple(ctx: TransitionContext, cx: number, cy: number, cols: string[], dur: number, d0 = 0) {
  const p = ctx.phone.getBoundingClientRect();
  const far = Math.hypot(Math.max(cx, p.width - cx), Math.max(cy, p.height - cy)) * 2 + 8;
  return cols.map((background, k) => {
    const c = mkFX(ctx.fx, {
      left: px(cx - far / 2),
      top: px(cy - far / 2),
      width: px(far),
      height: px(far),
      borderRadius: "50%",
      background,
      willChange: "transform",
      transform: "scale(0)",
    });
    c.animate([{ transform: `scale(${d0 / far})` }, { transform: "scale(1)" }], {
      duration: dur,
      delay: k * 85,
      easing: EZ,
      fill: "forwards",
    });
    return c;
  });
}

/** Mostra a cena nova em `at` ms com scale 1,04 → 1 e apaga as camadas FX. */
function reveal(ctx: TransitionContext, layers: HTMLElement[], at: number) {
  const n = ctx.next;
  n.style.opacity = "0";
  later(ctx, at, () => {
    n.style.opacity = "";
    n.animate([{ transform: "scale(1.04)" }, { transform: "none" }], { duration: 420, easing: EOUT });
    layers.forEach((c) =>
      c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: "forwards", easing: "ease-out" }),
    );
  });
}

/** Saída coreografada: o texto da cena velha sobe 2,4 cqh e some em cascata (18 ms entre elementos). */
export function exitText(old: HTMLElement, dur = 260) {
  const els = [...old.querySelectorAll<HTMLElement>(".tl.on, .ln.on, .f.on, .mono, .t3, .body, .small")]
    .filter((e) => !e.closest(".gf") && !e.closest("[data-share]"))
    .slice(0, 16);
  old.querySelectorAll<HTMLElement>(".gf.on").forEach((g) =>
    g.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(.9)" }], {
      duration: dur + 120,
      easing: EIN,
      fill: "forwards",
    }),
  );
  els.forEach((e, i) => {
    const t = getComputedStyle(e).transform;
    e.animate(
      [
        { opacity: 1, transform: t === "none" ? "translateY(0)" : t },
        { opacity: 0, transform: "translateY(-2.4cqh)" },
      ],
      { duration: dur, delay: i * 18, easing: EIN, fill: "forwards" },
    );
  });
}

/** O mesmo objeto atravessa de uma cena para a outra num arco (contínuo). */
function share(ctx: TransitionContext, key: string, dur: number) {
  const a = ctx.old.querySelector<HTMLElement>(`[data-share="${key}"]`);
  const b = ctx.next.querySelector<HTMLElement>(`[data-share="${key}"]`);
  if (!a || !b) return;
  const host = b.closest<HTMLElement>("[data-host]") ?? b;
  const p = ctx.phone.getBoundingClientRect();
  const ra = a.getBoundingClientRect();
  const rb = b.getBoundingClientRect();
  const fa = getComputedStyle(a).fontSize;
  const fb = getComputedStyle(b).fontSize;
  const c = a.cloneNode(true) as HTMLElement;
  c.removeAttribute("data-share");
  Object.assign(c.style, { position: "absolute", margin: "0", transform: "none", boxShadow: "0 3cqw 8cqw rgba(0,0,0,.35)" });
  ctx.fx.appendChild(c);
  a.style.visibility = "hidden";
  host.style.visibility = "hidden";
  const box = (r: DOMRect) => ({ left: r.left - p.left, top: r.top - p.top, width: r.width, height: r.height });
  const A = box(ra);
  const B = box(rb);
  const css = (o: { left: number; top: number; width: number; height: number }) => ({
    left: px(o.left),
    top: px(o.top),
    width: px(o.width),
    height: px(o.height),
  });
  const mid = {
    left: (A.left + B.left) / 2,
    top: Math.min(A.top, B.top) - p.height * 0.06,
    width: (A.width + B.width) / 2,
    height: (A.height + B.height) / 2,
  };
  c.animate([{ ...css(A), fontSize: fa }, { ...css(mid), offset: 0.5 }, { ...css(B), fontSize: fb }], {
    duration: dur,
    easing: EZ,
    fill: "forwards",
  })
    .finished.then(() => {
      host.style.visibility = "";
      return c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" }).finished;
    })
    .then(() => c.remove())
    .catch(() => {});
}

/** Ponto central (em px dentro do celular) e largura do alvo `[data-tr]` da cena velha. */
function targetBox(ctx: TransitionContext): { cx: number; cy: number; d: number; el: HTMLElement } | null {
  const t = ctx.old.querySelector<HTMLElement>(TARGET);
  if (!t) return null;
  const p = ctx.phone.getBoundingClientRect();
  const r = t.getBoundingClientRect();
  if (!r.width) return null;
  return { cx: r.left + r.width / 2 - p.left, cy: r.top + r.height / 2 - p.top, d: r.width, el: t };
}

/**
 * Roda a transição entre a cena velha e a nova. Sem alvo na cena velha, "entra no rótulo",
 * "match cut" e "mergulho" caem em "rótulo no prato".
 */
export function runTransition(spec: TransitionSpec, ctx: TransitionContext): TransitionTiming {
  const { old, next: n, fx, theme: th, prevTheme: pth } = ctx;
  const p = ctx.phone.getBoundingClientRect();
  const W = p.width;
  const H = p.height;
  const bg = flatBg(th);
  let kind = spec.kind;
  if (kind !== "push") exitText(old);

  // próximo destino: um avião cruza a tela e a esteira abre a cor da próxima cena
  if (kind === "voo") {
    const a = -27;
    const ar = (a * Math.PI) / 180;
    const len = W * 2.1;
    const x0 = -W * 0.35;
    const y0 = H * 0.66;
    const strip = { left: px(x0), top: px(y0 - H * 0.03), width: px(len), height: px(H * 0.06), transformOrigin: "0 50%" };
    const band = mkFX(fx, { ...strip, background: bg, transform: `rotate(${a}deg) scale(0,1)` });
    const lab = mkFX(fx, { ...strip, transform: `rotate(${a}deg)`, opacity: "0" });
    const span = document.createElement("span");
    Object.assign(span.style, {
      position: "absolute",
      left: px(W * 0.5),
      top: "50%",
      transform: "translateY(-50%)",
      font: `500 ${W * 0.03}px/1 var(--bb-mono)`,
      letterSpacing: ".16em",
      textTransform: "uppercase",
      color: th.ink,
      whiteSpace: "nowrap",
    });
    span.textContent = spec.text ?? "";
    lab.appendChild(span);
    lab.animate([{ opacity: 0 }, { opacity: 1, offset: 0.35 }, { opacity: 1, offset: 0.55 }, { opacity: 0, offset: 0.68 }, { opacity: 0 }], {
      duration: 1500,
      fill: "forwards",
    });
    band.animate(
      [
        { transform: `rotate(${a}deg) scale(0,1)` },
        { transform: `rotate(${a}deg) scale(1,1)`, offset: 0.5 },
        { transform: `rotate(${a}deg) scale(1,1)`, offset: 0.64 },
        { transform: `rotate(${a}deg) scale(1,40)` },
      ],
      { duration: 1500, easing: "cubic-bezier(.45,0,.25,1)", fill: "forwards" },
    );
    const pl = mkFX(fx, { left: px(x0 - W * 0.06), top: px(y0 - W * 0.06), width: px(W * 0.12), height: px(W * 0.12), color: th.ink });
    pl.innerHTML =
      '<svg viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true"><path fill="currentColor" d="M21.5 12c0-.8-.7-1.4-1.5-1.4h-5.3L9.6 2.5H7.8l2.6 8.1H5.2L3.4 8.2H2l1.1 3.8L2 15.8h1.4l1.8-2.4h5.2l-2.6 8.1h1.8l5.1-8.1H20c.8 0 1.5-.6 1.5-1.4z"/></svg>';
    const dx = len * Math.cos(ar);
    const dy = len * Math.sin(ar);
    pl.animate(
      [
        { transform: `translate(0,0) rotate(${a}deg) scale(.8)` },
        { transform: `translate(${dx * 0.55}px,${dy * 0.55}px) rotate(${a}deg) scale(1.1)`, offset: 0.55 },
        { transform: `translate(${dx}px,${dy}px) rotate(${a - 8}deg) scale(1.3)` },
      ],
      { duration: 1050, easing: "cubic-bezier(.4,0,.3,1)", fill: "forwards" },
    );
    old.animate([{ transform: "none" }, { transform: "scale(.97)" }], { duration: 1400, easing: EZ, fill: "forwards" });
    reveal(ctx, [band, pl], 1480);
    return { start: -1520, end: 1850 };
  }

  // match cut do disco: o disco da cena velha cai, cresce e troca de cor; é o que sobe na nova
  if (kind === "match") {
    const t = targetBox(ctx);
    if (t) {
      const { cx, cy, d } = t;
      const disc = { left: px(cx - d / 2), top: px(cy - d / 2), width: px(d), height: px(d), borderRadius: "50%" };
      const bgr = mkFX(fx, { inset: "0", background: bg, opacity: "0" });
      const c1 = mkFX(fx, { ...disc, background: pth.vin });
      const c2 = mkFX(fx, { ...disc, background: th.vin, opacity: "0" });
      t.el.style.visibility = "hidden";
      const tx = W / 2 - cx;
      const ty = H * 1.08 - cy;
      const sc = (W * 1.12) / d;
      const kf = [
        { transform: "none" },
        { transform: `translate(${tx * 0.25}px,${-H * 0.05}px) scale(1.06)`, offset: 0.28 },
        { transform: `translate(${tx}px,${ty}px) scale(${sc})` },
      ];
      c1.animate(kf, { duration: 920, easing: EZ, fill: "forwards" });
      c2.animate(kf, { duration: 920, easing: EZ, fill: "forwards" });
      c2.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 420, fill: "forwards" });
      bgr.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 330, fill: "forwards" });
      reveal(ctx, [bgr, c1, c2], 900);
      return { start: -980, end: 1300 };
    }
    kind = "label";
  }

  // mergulho no sulco: zoom 6× girando 24° em volta do disco; anéis da cena nova crescem dele
  if (kind === "mergulho") {
    const t = targetBox(ctx);
    const cx = t ? t.cx : W / 2;
    const cy = t ? Math.min(H * 0.92, t.cy - t.el.getBoundingClientRect().height / 2 + t.d / 2) : H * 0.85;
    old.style.transformOrigin = `${cx}px ${cy}px`;
    old.animate([{ transform: "scale(1) rotate(0)" }, { transform: "scale(6) rotate(24deg)" }], {
      duration: 950,
      easing: "cubic-bezier(.55,0,.75,.2)",
      fill: "forwards",
    });
    const R = H * 1.7;
    const g = mkFX(fx, {
      left: px(cx - R),
      top: px(cy - R),
      width: px(2 * R),
      height: px(2 * R),
      borderRadius: "50%",
      background: `repeating-radial-gradient(circle,${bg} 0 13px,transparent 13px 21px)`,
      opacity: "0",
    });
    g.animate(
      [
        { opacity: 0, transform: "scale(.12) rotate(0)" },
        { opacity: 1, transform: "scale(.9) rotate(30deg)", offset: 0.7 },
        { opacity: 1, transform: "scale(1.5) rotate(40deg)" },
      ],
      { duration: 900, delay: 260, easing: EZ, fill: "forwards" },
    );
    const full = mkFX(fx, { inset: "0", background: bg, opacity: "0" });
    full.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay: 880, fill: "forwards" });
    reveal(ctx, [g, full], 1120);
    return { start: -1180, end: 1480 };
  }

  // agulha risca: a cena pula para trás e para a frente, riscos cruzam a tela, a nova entra de 34%
  if (kind === "risca") {
    old.animate(
      [
        { transform: "none" },
        { transform: "translateX(-7%) skewX(-6deg)", offset: 0.16 },
        { transform: "translateX(5%) skewX(5deg)", offset: 0.32 },
        { transform: "translateX(-6%) skewX(-6deg)", offset: 0.5 },
        { transform: "translateX(3%) skewX(2deg)", offset: 0.66 },
        { transform: "translateX(-125%) skewX(-12deg)" },
      ],
      { duration: 780, easing: "linear", fill: "forwards" },
    );
    for (let i = 0; i < 6; i++) {
      const l = mkFX(fx, { left: "0", top: `${12 + i * 14}%`, width: "100%", height: px(i % 2 ? 2 : 4), background: pth.ink, opacity: "0" });
      l.animate(
        [
          { transform: "translateX(-100%)", opacity: 0.85 },
          { transform: "translateX(100%)", opacity: 0 },
        ],
        { duration: 300, delay: 90 + i * 85, easing: "linear", fill: "forwards" },
      );
    }
    n.style.opacity = "0";
    later(ctx, 660, () => {
      n.style.opacity = "";
      n.animate([{ transform: "translateX(34%)" }, { transform: "translateX(-3%)", offset: 0.6 }, { transform: "none" }], {
        duration: 560,
        easing: EOUT,
      });
    });
    return { start: -920, end: 1320 };
  }

  // capa desliza: a capa do álbum nº 1, do tamanho da tela, entra, para e sai levando a cena velha
  if (kind === "capa") {
    const c = spec.cover ?? { bg: BB.cobalto, accent: BB.ambar };
    const sl = mkFX(fx, {
      left: px(-W * 0.04),
      top: px(-H * 0.02),
      width: px(W * 1.08),
      height: px(H * 1.04),
      borderRadius: px(W * 0.02),
      overflow: "hidden",
      background: c.bg,
      boxShadow: `0 0 ${W * 0.1}px rgba(0,0,0,.35)`,
      transform: "translateX(112%)",
    });
    if (c.image) {
      const img = document.createElement("img");
      img.src = c.image;
      img.alt = "";
      img.crossOrigin = "anonymous";
      Object.assign(img.style, { position: "absolute", inset: "0", width: "100%", height: "100%", objectFit: "cover" });
      sl.appendChild(img);
    } else {
      if (c.accent) {
        const i = document.createElement("i");
        Object.assign(i.style, { position: "absolute", right: "-14%", top: "-6%", width: "84%", aspectRatio: "1", borderRadius: "50%", background: c.accent });
        sl.appendChild(i);
      }
      if (c.mark) {
        const b = document.createElement("b");
        Object.assign(b.style, {
          position: "absolute",
          left: "9%",
          bottom: "8%",
          font: `800 ${W * 0.34}px/1 var(--bb-sans)`,
          letterSpacing: "-.06em",
          color: BB.creme,
        });
        b.textContent = c.mark;
        sl.appendChild(b);
      }
    }
    sl.animate(
      [
        { transform: "translateX(112%) rotate(4deg)" },
        { transform: "translateX(0) rotate(0)", offset: 0.44 },
        { transform: "translateX(0) rotate(0)", offset: 0.54 },
        { transform: "translateX(-118%) rotate(-5deg)" },
      ],
      { duration: 1250, easing: EZ, fill: "forwards" },
    );
    old.animate([{ transform: "none" }, { transform: "translateX(-12%)" }], { duration: 560, easing: EZ, fill: "forwards" });
    n.style.opacity = "0";
    later(ctx, 620, () => {
      n.style.opacity = "";
      old.style.opacity = "0";
      n.animate([{ transform: "translateX(10%)" }, { transform: "none" }], { duration: 640, easing: EOUT });
    });
    return { start: -1050, end: 1400 };
  }

  // braço varre: pivô no canto de cima à direita, de 180° a 88°; o que ele varreu ganha a cor nova
  if (kind === "braco") {
    const L = H * 2.5;
    const w = W * 0.028;
    const g = mkFX(fx, { left: px(W * 1.01), top: px(-H * 0.012), width: "0", height: "0", transformOrigin: "0 0", transform: "rotate(180deg)" });
    const part = (css: Partial<CSSStyleDeclaration>) => {
      const i = document.createElement("i");
      i.style.position = "absolute";
      Object.assign(i.style, css);
      g.appendChild(i);
    };
    part({ left: "0", top: "0", width: px(L), height: px(L), background: bg });
    part({ left: "0", top: px(-w / 2), width: px(H * 1.25), height: px(w), borderRadius: px(w), background: th.acc });
    part({ left: px(H * 1.21), top: px(-W * 0.05), width: px(W * 0.1), height: px(W * 0.1), borderRadius: px(W * 0.012), background: th.acc });
    g.animate([{ transform: "rotate(180deg)" }, { transform: "rotate(88deg)" }], {
      duration: 1050,
      easing: "cubic-bezier(.5,0,.3,1)",
      fill: "forwards",
    });
    reveal(ctx, [g], 1060);
    return { start: -1100, end: 1400 };
  }

  // tinta: uma gota creme cai, achata, explode em 16 respingos e a cor nova cresce do ponto
  if (kind === "tinta") {
    const cx = W / 2;
    const cy = H * 0.48;
    const d = W * 0.13;
    const dot = { left: px(cx - d / 2), top: px(cy - d / 2), width: px(d), height: px(d), borderRadius: "50%" };
    const drop = mkFX(fx, { ...dot, background: BB.creme });
    drop.animate(
      [
        { transform: `translateY(${-H * 0.62}px) scale(.8,1.35)` },
        { transform: "translateY(0) scale(.8,1.35)", offset: 0.74 },
        { transform: "translateY(0) scale(1.8,.42)" },
      ],
      { duration: 540, easing: EIN, fill: "forwards" },
    );
    const cols = [BB.rosa, BB.ambar, BB.cobalto, BB.turquesa, BB.creme, BB.lilas, BB.preto];
    const layers: HTMLElement[] = [drop];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + (i % 2) * 0.18;
      const r = W * (0.16 + ((i * 37) % 10) / 28);
      const sz = W * (0.035 + ((i * 13) % 5) / 55);
      const b = mkFX(fx, {
        left: px(cx - sz / 2),
        top: px(cy - sz / 2),
        width: px(sz),
        height: px(sz * (i % 3 ? 1 : 0.6)),
        borderRadius: "50%",
        background: cols[i % cols.length],
        transform: "scale(0)",
      });
      b.animate(
        [
          { transform: "translate(0,0) scale(.2)" },
          { transform: `translate(${(Math.cos(a) * r).toFixed(1)}px,${(Math.sin(a) * r).toFixed(1)}px) scale(1)` },
        ],
        { duration: 440, delay: 520, easing: EOUT, fill: "forwards" },
      );
      layers.push(b);
    }
    const cv = mkFX(fx, { ...dot, background: bg, transform: "scale(0)" });
    cv.animate([{ transform: "scale(.4)" }, { transform: `scale(${((Math.hypot(W, H) * 1.15) / d).toFixed(2)})` }], {
      duration: 620,
      delay: 700,
      easing: EZ,
      fill: "forwards",
    });
    layers.push(cv);
    reveal(ctx, layers, 1300);
    return { start: -1360, end: 1650 };
  }

  // giro do prato: as duas cenas giram juntas em volta de um eixo em (50%, 185%), ±34°
  if (kind === "giro") {
    fx.style.zIndex = "-1";
    mkFX(fx, { inset: "-20%", background: BB.preto });
    const org = "50% 185%";
    old.style.transformOrigin = org;
    n.style.transformOrigin = org;
    old.animate([{ transform: "rotate(0deg)" }, { transform: "rotate(-34deg)" }], { duration: 980, easing: EZ, fill: "forwards" });
    n.animate([{ transform: "rotate(34deg)" }, { transform: "rotate(0deg)" }], { duration: 980, easing: EZ, fill: "backwards" });
    later(ctx, 1000, () => {
      fx.style.zIndex = "";
      n.style.transformOrigin = "";
    });
    return { start: -820, end: 1100 };
  }

  // ondas do sulco: a cor nova entra em faixas concêntricas a partir do toque
  if (kind === "sulco") {
    const cs = ripple(ctx, W * (ctx.x / 100), H * (ctx.y / 100), [th.vin, th.acc, bg], 820);
    old.animate([{ transform: "scale(1)" }, { transform: "scale(1.06)" }], { duration: 900, easing: EZ, fill: "forwards" });
    reveal(ctx, cs, 1000);
    return { start: -1050, end: 1350 };
  }

  // entra no rótulo (ou no selo, ou pelo furo): zoom de 1,6 a partir do alvo; círculos crescem dali
  if (kind === "disc") {
    const t = targetBox(ctx);
    if (t) {
      old.style.transformOrigin = `${t.cx}px ${t.cy}px`;
      old.animate([{ transform: "scale(1)" }, { transform: "scale(1.6)" }], { duration: 820, easing: EZ, fill: "forwards" });
      reveal(ctx, circles(ctx, t.cx, t.cy, Math.max(6, t.d), [th.vin, bg], 760), 720);
      return { start: -900, end: 1150 };
    }
    kind = "label";
  }

  // rótulo no prato (plano B): um rótulo cai girando no centro e cresce
  if (kind === "label") {
    const cx = W / 2;
    const cy = H / 2;
    const d = W * 0.26;
    const lab = mkFX(fx, {
      left: px(cx - d / 2),
      top: px(cy - d / 2),
      width: px(d),
      height: px(d),
      borderRadius: "50%",
      background: bg,
      boxShadow: `0 0 0 ${d * 0.5}px ${th.vin}`,
    });
    const hole = document.createElement("i");
    Object.assign(hole.style, {
      position: "absolute",
      left: "50%",
      top: "50%",
      width: px(d * 0.09),
      height: px(d * 0.09),
      margin: px(-d * 0.045),
      borderRadius: "50%",
      background: BB.preto,
    });
    lab.appendChild(hole);
    n.style.opacity = "0";
    lab.animate([{ transform: "scale(0) rotate(-120deg)" }, { transform: "scale(1) rotate(0deg)" }], {
      duration: 380,
      easing: "cubic-bezier(.34,1.3,.64,1)",
      fill: "forwards",
    });
    old.animate([{ transform: "scale(1)" }, { transform: "scale(.96)" }], { duration: 900, easing: EZ, fill: "forwards" });
    later(ctx, 380, () => {
      if (!lab.isConnected) return;
      lab.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 80, delay: 40, fill: "forwards" });
      reveal(ctx, circles(ctx, cx, cy, [d * 2, d], [th.vin, bg], 640), 600);
    });
    return { start: -1100, end: 1400 };
  }

  if (kind === "push") {
    // contínuo (um objeto atravessa) ou voltar (desliza para a direita)
    const dd = spec.dir ?? 1;
    const dur = spec.share ? 820 : 620;
    if (spec.share) share(ctx, spec.share, dur);
    old.animate([{ transform: "none" }, { transform: `translateX(${-100 * dd}%)` }], { duration: dur, easing: EZ, fill: "forwards" });
    n.animate([{ transform: `translateX(${100 * dd}%)` }, { transform: "none" }], { duration: dur, easing: EZ, fill: "backwards" });
    return { start: spec.share ? -720 : -520, end: dur + 380 };
  }

  return NO_TRANSITION;
}

/** Desfaz o que uma transição deixou na cena (quando a pessoa troca de cena no meio dela). */
export function resetScene(el: HTMLElement) {
  // Só as animações da transição (Web Animations); as de CSS (giros, letreiros) continuam.
  el.getAnimations({ subtree: true }).forEach((a) => {
    if (typeof CSSAnimation !== "undefined" && a instanceof CSSAnimation) return;
    if (typeof CSSTransition !== "undefined" && a instanceof CSSTransition) return;
    a.cancel();
  });
  el.style.opacity = "";
  el.style.transformOrigin = "";
  el.querySelectorAll<HTMLElement>("[data-share],[data-host],[data-tr]").forEach((s) => {
    s.style.visibility = "";
  });
}
