"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";
import { useBeatbackI18n } from "@/i18n/beatback/client";
import {
  BACK_ZONE,
  barFill,
  ENTER_DELAY_MS,
  HOLD_MS,
  nextMove,
  progressGroups,
  trackNumber,
  type StoryStep,
} from "@/lib/beatback/player";
import { logoColorsFor, SCENE_THEMES, type SceneTheme } from "@/lib/beatback/story-themes";
import { dmMono } from "./fonts";
import "./beatback-player.css";

/** Comandos que uma cena pode usar (botões dentro dela, como "Tocar meu ano" ou o palpite). */
export type PlayerApi = {
  go: (index: number) => void;
  applyBeat: (beat: number) => void;
  advance: () => void;
};

export type PlayerScene = StoryStep & {
  /** Texto da pílula "tocando agora" em cada tempo (o último vale para os seguintes). */
  np?: readonly (string | null)[];
  /** Desenha a cena no tempo atual (-1 antes do primeiro tempo). Botões usam `usePlayerApi()`. */
  render: (beat: number) => ReactNode;
  /**
   * Toque à direita antes do avanço normal. Devolve `true` quando a cena cuidou dele
   * (por exemplo, a abertura que espera o "Tocar meu ano").
   */
  onNext?: (beat: number, api: PlayerApi) => boolean;
};

type Props = {
  scenes: readonly PlayerScene[];
  /** Número de prensagem ("0417"): nunca o @. */
  pressing: string;
  /** Tecla M. */
  onToggleSound?: () => void;
};

const PlayerApiContext = createContext<PlayerApi | null>(null);

/** Comandos do player para os botões de dentro de uma cena. */
export function usePlayerApi(): PlayerApi {
  const api = useContext(PlayerApiContext);
  if (!api) throw new Error("usePlayerApi fora do BeatbackPlayer");
  return api;
}

/** Classe de quem entra no tempo `k` (`.on`) e de quem sai no tempo `x` (`.gone`). */
export function beatClass(beat: number, k: number, base = "", x?: number): string {
  const parts = [base];
  if (beat >= k) parts.push("on");
  if (x != null && beat >= x) parts.push("gone");
  return parts.filter(Boolean).join(" ");
}

/**
 * Stories do Beatback 2026 (protótipo v20): moldura 9:16 medida em cqw/cqh, topo com barras por
 * lado do disco, logo, "tocando agora" e lado/faixa, e navegação por tempos.
 * - Toque à direita avança um tempo (no último, a cena); à esquerda volta de cena; segurar pausa.
 * - Setas, Espaço (pausa) e M (som) no teclado.
 * - Um único requestAnimationFrame conta o tempo e enche as barras, escrevendo direto no estilo.
 */
export function BeatbackPlayer({ scenes, pressing, onToggleSound }: Props) {
  const { b } = useBeatbackI18n();
  const p = b.player;

  const [cur, setCur] = useState(0);
  const [beat, setBeat] = useState(-1);
  const [paused, setPaused] = useState(false);
  const [np, setNp] = useState<string | null>(null);

  // Fonte da verdade do relógio (o rAF lê e escreve aqui sem passar pelo React a cada quadro).
  const clock = useRef({ cur: 0, beat: -1, elapsed: ENTER_DELAY_MS, paused: false, ready: false });
  const scenesRef = useRef(scenes);
  const barsRef = useRef<(HTMLElement | null)[]>([]);
  const phoneRef = useRef<HTMLElement>(null);
  const press = useRef<{ timer: ReturnType<typeof setTimeout> | null } | null>(null);

  useEffect(() => {
    scenesRef.current = scenes;
  }, [scenes]);

  const applyBeat = useCallback((k: number) => {
    const c = clock.current;
    const scene = scenesRef.current[c.cur];
    c.beat = k;
    c.elapsed = 0;
    setBeat(k);
    if (scene?.np) setNp(scene.np[Math.min(k, scene.np.length - 1)] ?? null);
  }, []);

  const go = useCallback((i: number) => {
    if (i < 0 || i >= scenesRef.current.length) return;
    const c = clock.current;
    c.cur = i;
    c.beat = -1;
    c.elapsed = ENTER_DELAY_MS;
    setCur(i);
    setBeat(-1);
  }, []);

  const advance = useCallback(() => {
    const c = clock.current;
    const all = scenesRef.current;
    const move = nextMove(c.cur, c.beat, all[c.cur].dur, all.length);
    if (move === "beat") applyBeat(c.beat + 1);
    else if (move === "scene") go(c.cur + 1);
  }, [applyBeat, go]);

  const api = useMemo<PlayerApi>(() => ({ go, applyBeat, advance }), [go, applyBeat, advance]);

  const next = useCallback(() => {
    const c = clock.current;
    if (c.beat < 0) return;
    const scene = scenesRef.current[c.cur];
    if (scene.onNext?.(c.beat, api)) return;
    advance();
  }, [advance, api]);

  const back = useCallback(() => go(Math.max(0, clock.current.cur - 1)), [go]);

  const setPause = useCallback((v: boolean) => {
    clock.current.paused = v;
    setPaused(v);
  }, []);

  // Fontes carregadas antes da primeira cena (as medidas dos títulos dependem delas).
  useEffect(() => {
    let alive = true;
    const ready = () => {
      if (alive) clock.current.ready = true;
    };
    if (document.fonts?.ready) document.fonts.ready.then(ready, ready);
    else ready();
    return () => {
      alive = false;
    };
  }, []);

  // Relógio único: conta o tempo da cena, avança sozinho e enche as barras.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(64, now - last);
      last = now;
      const c = clock.current;
      const all = scenesRef.current;
      if (c.ready && !c.paused && all[c.cur]) {
        c.elapsed += dt;
        if (c.beat < 0) {
          if (c.elapsed >= 0) applyBeat(0);
        } else {
          const d = all[c.cur].dur[c.beat];
          if (d != null && c.elapsed >= d) advance();
        }
      }
      const dur = all[c.cur]?.dur ?? [];
      barsRef.current.forEach((bar, i) => {
        if (bar) bar.style.transform = `scaleX(${barFill(i, c.cur, c.beat, c.elapsed, dur)})`;
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [applyBeat, advance]);

  // Teclado: setas, Espaço e M.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) return;
      if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft") back();
      else if (e.key === " ") {
        e.preventDefault();
        setPause(!clock.current.paused);
      } else if (e.key === "m" || e.key === "M") onToggleSound?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, back, setPause, onToggleSound]);

  // A página fica parada atrás dos Stories.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Toque: direita avança, esquerda volta, segurar pausa.
  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if ((e.target as Element).closest("button, a, input")) return;
    press.current = { timer: setTimeout(() => setPause(true), HOLD_MS) };
  };
  const onPointerUp = (e: PointerEvent<HTMLElement>) => {
    const down = press.current;
    if (!down) return;
    press.current = null;
    if (down.timer) clearTimeout(down.timer);
    if (clock.current.paused) {
      setPause(false);
      return;
    }
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    if (x > BACK_ZONE) next();
    else back();
  };
  const onPointerCancel = () => {
    if (press.current?.timer) clearTimeout(press.current.timer);
    press.current = null;
    setPause(false);
  };

  const scene = scenes[cur];
  const theme: SceneTheme = SCENE_THEMES[scene.theme];
  const logo = logoColorsFor(theme);
  const groups = progressGroups(scenes);
  const n = trackNumber(scenes, cur);
  const cat = n == null ? p.sides.hidden : p.track(p.sides[scene.side], String(n).padStart(2, "0"));

  const phoneStyle = {
    "--cink": theme.ink,
    "--cacc": theme.acc,
    "--logo": logo.disc,
    "--logoink": logo.ink,
  } as CSSProperties;
  const sceneStyle = {
    background: theme.bg,
    color: theme.ink,
    "--acc": theme.acc,
    "--tg": theme.tg,
    "--y26": theme.y26 ?? theme.acc,
    "--ti": theme.ti,
  } as CSSProperties;

  return (
    <div className={`bb ${dmMono.variable}`}>
      <main
        ref={phoneRef}
        className={`phone${paused ? " paused" : ""}`}
        style={phoneStyle}
        aria-label={p.label}
        aria-describedby="bb-controls"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
      >
        <p id="bb-controls" className="sr-only">
          {p.controls}
        </p>
        <div className="stage" aria-live="polite">
          <section key={`${scene.id}-${cur}`} className="sc" style={sceneStyle} data-scene={scene.id}>
            <PlayerApiContext value={api}>{scene.render(beat)}</PlayerApiContext>
          </section>
        </div>
        <div className="fx" aria-hidden="true" />
        <div className="chrome">
          <div className="bars" aria-hidden="true">
            {groups.map((g) => (
              <div key={`${g.side}-${g.indexes[0]}`} className="grp" style={{ flex: g.indexes.length }}>
                <div>
                  {g.indexes.map((i) => (
                    <span key={i} className="pb">
                      <i
                        ref={(el) => {
                          barsRef.current[i] = el;
                        }}
                      />
                    </span>
                  ))}
                </div>
                <small>{g.side === "sideA" ? p.groups.sideA : g.side === "sideB" ? p.groups.sideB : ""}</small>
              </div>
            ))}
          </div>
          <div className="top">
            <div className="logo">
              <svg viewBox="-10 -10 20 20" aria-hidden="true">
                <circle r="10" fill="var(--logo)" />
                <text
                  y="4.2"
                  textAnchor="middle"
                  fontFamily="var(--bb-sans)"
                  fontWeight="800"
                  fontSize="13"
                  fill="var(--logoink)"
                >
                  s
                </text>
              </svg>
              <span>ulco</span>
            </div>
            <div className={`np${np ? " show" : ""}`} aria-label={np ? `${p.nowPlaying}: ${np}` : undefined}>
              <span className="eqm" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className="npt">{np}</span>
            </div>
          </div>
          <div className="hdl">
            <span>{p.pressing(pressing)}</span>
            <span>{cat}</span>
          </div>
        </div>
        <div className="pz" aria-hidden={!paused}>
          {p.paused}
        </div>
      </main>
    </div>
  );
}
