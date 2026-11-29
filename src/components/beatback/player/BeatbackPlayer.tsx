"use client";

import {
  createContext,
  memo,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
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
import { transitionFor } from "@/lib/beatback/story-route";
import { logoColorsFor, SCENE_THEMES, type SceneTheme } from "@/lib/beatback/story-themes";
import { resetScene, runTransition, type SlideCover, type TransitionTiming } from "@/lib/beatback/transitions";
import { dmMono } from "./fonts";
import "./beatback-player.css";

/** Comandos que uma cena pode usar (botões dentro dela, como "Tocar meu ano" ou o palpite). */
export type PlayerApi = {
  go: (index: number) => void;
  applyBeat: (beat: number) => void;
  advance: () => void;
  /** Velocidade alvo dos discos (1 gira, 0 para devagar, com inércia). */
  setSpin: (target: number) => void;
  /** Troca o texto da pílula "tocando agora" (null esconde). */
  setNowPlaying: (text: string | null) => void;
  /**
   * A cena cuida do toque à direita enquanto o handler estiver registrado (devolve `true` quando
   * cuidou). A abertura usa para o "Tocar meu ano". Passe null para soltar.
   */
  setTapHandler: (fn: (() => boolean) | null) => void;
  /** Destrava o som (chamar dentro do toque da pessoa, como no "Tocar meu ano"). */
  startAudio: () => void;
};

export type PlayerScene = StoryStep & {
  /** Texto da pílula "tocando agora" em cada tempo (o último vale para os seguintes). */
  np?: readonly (string | null)[];
  /** Velocidade inicial dos discos na cena (padrão 1). */
  spin?: number;
  /** Tema próprio da cena (a cor da capa ou da foto); sem ele, vale `SCENE_THEMES[theme]`. */
  themeOverride?: SceneTheme;
  /** "capa desliza": a capa do álbum nº 1 que atravessa a tela na saída. */
  exitCover?: SlideCover;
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
  /** Tecla M e toque na pílula "tocando agora". Sem ele, não há som. */
  onToggleSound?: () => void;
  /** Som desligado (para o rótulo da pílula). */
  muted?: boolean;
  /** O "tocando agora" mudou (o áudio troca de prévia). */
  onNowPlaying?: (text: string | null) => void;
  /** Primeiro toque: destravar o som. */
  onStartAudio?: () => void;
  /** Só na bancada: expõe `window.__bb` (go, applyBeat, pause), como no protótipo. */
  debugHook?: boolean;
};

const themeOf = (s: Pick<PlayerScene, "theme" | "themeOverride">): SceneTheme => s.themeOverride ?? SCENE_THEMES[s.theme];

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

/** Troca de cena pedida e ainda não desenhada (a transição roda depois que a cena nova monta). */
type Pending = { from: number; to: number; back: boolean; x: number; y: number };
type Spinner = { el: HTMLElement; k: number };

const reducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const idle = (fn: () => void) =>
  "requestIdleCallback" in window ? window.requestIdleCallback(fn, { timeout: 600 }) : setTimeout(fn, 1);

type LayerProps = {
  index: number;
  scene: PlayerScene;
  beat: number;
  role: "pre" | "old" | "cur";
  api: PlayerApi;
  register: (index: number, el: HTMLElement | null) => void;
  registerTap: (index: number, fn: (() => boolean) | null) => void;
};

/**
 * Uma cena montada no palco. Fica memorizada: o topo, a pílula e o fim da transição mudam o
 * estado do player sem redesenhar as cenas (é o que segurava quadros nas trocas).
 */
const SceneLayer = memo(function SceneLayer({ index, scene, beat, role, api, register, registerTap }: LayerProps) {
  const th = themeOf(scene);
  const style = {
    background: th.bg,
    color: th.ink,
    "--acc": th.acc,
    "--tg": th.tg,
    "--y26": th.y26 ?? th.acc,
    "--ti": th.ti,
    ...(role === "pre" ? { visibility: "hidden", pointerEvents: "none" } : {}),
  } as CSSProperties;
  const ref = useCallback((el: HTMLElement | null) => register(index, el), [register, index]);
  const sceneApi = useMemo<PlayerApi>(
    () => ({ ...api, setTapHandler: (fn) => registerTap(index, fn) }),
    [api, registerTap, index],
  );
  const content = useMemo(() => scene.render(beat), [scene, beat]);
  return (
    <section
      ref={ref}
      className="sc"
      style={style}
      data-scene={scene.id}
      aria-hidden={role === "cur" ? undefined : true}
      inert={role !== "cur"}
    >
      <PlayerApiContext value={sceneApi}>{content}</PlayerApiContext>
    </section>
  );
});

/**
 * Stories do Beatback 2026 (protótipo v20): moldura 9:16 medida em cqw/cqh, topo com barras por
 * lado do disco, logo, "tocando agora" e lado/faixa, e navegação por tempos.
 * - Toque à direita avança um tempo (no último, a cena); à esquerda volta de cena; segurar pausa.
 * - Setas, Espaço (pausa) e M (som) no teclado.
 * - Na troca, a cena velha e a nova ficam juntas enquanto a transição roda na camada FX.
 * - A próxima cena é montada antes, escondida, num momento livre.
 * - Um único requestAnimationFrame conta o tempo, enche as barras e gira os discos (`.spin`,
 *   e `[data-k]` nos grafismos, numa fração da rotação), escrevendo direto no estilo.
 */
export function BeatbackPlayer({ scenes, onToggleSound, muted = true, onNowPlaying, onStartAudio, debugHook }: Props) {
  const { b } = useBeatbackI18n();
  const p = b.player;

  const [cur, setCur] = useState(0);
  const [beat, setBeat] = useState(-1);
  const [old, setOld] = useState<{ index: number; beat: number } | null>(null);
  const [pre, setPre] = useState<number | null>(null);
  const [chromeIdx, setChromeIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [np, setNp] = useState<string | null>(null);

  // Fonte da verdade do relógio (o rAF lê e escreve aqui sem passar pelo React a cada quadro).
  const clock = useRef({ cur: 0, beat: -1, elapsed: ENTER_DELAY_MS, paused: false, ready: false });
  const spin = useRef({ target: 1, speed: 0, angle: 0, gangle: 0 });
  const spinners = useRef<{ spins: HTMLElement[]; gsp: Spinner[] }>({ spins: [], gsp: [] });
  const scenesRef = useRef(scenes);
  const sections = useRef(new Map<number, HTMLElement>());
  const barsRef = useRef<(HTMLElement | null)[]>([]);
  const fxRef = useRef<HTMLDivElement>(null);
  const phoneRef = useRef<HTMLElement>(null);
  const pending = useRef<Pending | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const tap = useRef({ x: 50, y: 50 });
  const press = useRef<{ timer: ReturnType<typeof setTimeout> | null } | null>(null);
  const tapHandlers = useRef(new Map<number, () => boolean>());
  const audioRef = useRef({ onNowPlaying, onStartAudio });
  useEffect(() => {
    audioRef.current = { onNowPlaying, onStartAudio };
  }, [onNowPlaying, onStartAudio]);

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

  const goTo = useCallback((i: number, back = false) => {
    const all = scenesRef.current;
    const c = clock.current;
    if (i < 0 || i >= all.length || i === c.cur) return;
    pending.current = { from: c.cur, to: i, back, x: tap.current.x, y: tap.current.y };
    // Fica parado até a transição dizer quando os tempos começam (efeito de layout abaixo).
    setOld({ index: c.cur, beat: c.beat });
    c.elapsed = -1e9;
    c.beat = -1;
    c.cur = i;
    spin.current.target = all[i].spin ?? 1;
    setCur(i);
    setBeat(-1);
    setPre((p0) => (p0 === i ? p0 : null));
  }, []);

  const go = useCallback((i: number) => goTo(i), [goTo]);

  const advance = useCallback(() => {
    const c = clock.current;
    const all = scenesRef.current;
    const move = nextMove(c.cur, c.beat, all[c.cur].dur, all.length);
    if (move === "beat") applyBeat(c.beat + 1);
    else if (move === "scene") goTo(c.cur + 1);
  }, [applyBeat, goTo]);

  const setSpin = useCallback((v: number) => {
    spin.current.target = v;
  }, []);

  const registerTap = useCallback((index: number, fn: (() => boolean) | null) => {
    if (fn) tapHandlers.current.set(index, fn);
    else tapHandlers.current.delete(index);
  }, []);

  const setTapHandler = useCallback((fn: (() => boolean) | null) => {
    registerTap(clock.current.cur, fn);
  }, [registerTap]);

  const startAudio = useCallback(() => audioRef.current.onStartAudio?.(), []);

  const registerSection = useCallback((index: number, el: HTMLElement | null) => {
    if (el) sections.current.set(index, el);
    else sections.current.delete(index);
  }, []);

  const api = useMemo<PlayerApi>(
    () => ({ go, applyBeat, advance, setSpin, setNowPlaying: setNp, setTapHandler, startAudio }),
    [go, applyBeat, advance, setSpin, setTapHandler, startAudio],
  );

  // O áudio acompanha o "tocando agora".
  useEffect(() => {
    audioRef.current.onNowPlaying?.(np);
  }, [np]);

  const next = useCallback(
    (x = 75, y = 50) => {
      tap.current = { x, y };
      const c = clock.current;
      if (c.beat < 0) return;
      const scene = scenesRef.current[c.cur];
      if (tapHandlers.current.get(c.cur)?.()) return;
      if (scene.onNext?.(c.beat, api)) return;
      advance();
    },
    [advance, api],
  );

  const back = useCallback(
    (x = 25, y = 50) => {
      tap.current = { x, y };
      goTo(Math.max(0, clock.current.cur - 1), true);
    },
    [goTo],
  );

  const setPause = useCallback((v: boolean) => {
    clock.current.paused = v;
    setPaused(v);
  }, []);

  // A transição roda assim que a cena nova está no DOM, antes de pintar.
  useLayoutEffect(() => {
    const job = pending.current;
    const fx = fxRef.current;
    const phone = phoneRef.current;
    if (!job || job.to !== cur || !fx || !phone) return;
    pending.current = null;

    timers.current.forEach(clearTimeout);
    timers.current = [];
    fx.replaceChildren();
    fx.style.zIndex = "";

    const all = scenesRef.current;
    const oldEl = sections.current.get(job.from);
    const newEl = sections.current.get(job.to);
    if (!newEl) return;
    resetScene(newEl);
    newEl.style.visibility = "";
    if (oldEl) {
      resetScene(oldEl);
      oldEl.style.pointerEvents = "none";
    }

    let t: TransitionTiming = { start: ENTER_DELAY_MS, end: 0 };
    const ctxTimers: ReturnType<typeof setTimeout>[] = [];
    if (oldEl && !reducedMotion()) {
      const spec = transitionFor(all[job.from].id, all[job.to].id, job.back);
      t = runTransition(
        {
          ...spec,
          text: spec.kind === "voo" ? p.flightToGenres : undefined,
          cover: spec.kind === "capa" ? all[job.from].exitCover : undefined,
        },
        {
          phone,
          fx,
          old: oldEl,
          next: newEl,
          theme: themeOf(all[job.to]),
          prevTheme: themeOf(all[job.from]),
          x: job.x,
          y: job.y,
          timers: ctxTimers,
        },
      );
    }
    timers.current.push(...ctxTimers);
    clock.current.elapsed = t.start;

    // Discos que giram: os da cena nova e, durante a troca, os da velha (ela gira enquanto sai).
    const collect = (el?: HTMLElement) => ({
      spins: el ? [...el.querySelectorAll<HTMLElement>(".spin")] : [],
      gsp: el ? [...el.querySelectorAll<HTMLElement>("[data-k]")].map((g) => ({ el: g, k: Number(g.dataset.k) || 0 })) : [],
    });
    const a = collect(newEl);
    const o = collect(oldEl);
    spinners.current = { spins: [...a.spins, ...o.spins], gsp: [...a.gsp, ...o.gsp] };

    const later = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));
    later(Math.max(0, -t.start - 350), () => setChromeIdx(job.to));
    later(t.end, () => {
      setOld(null);
      fx.replaceChildren();
      spinners.current = a;
    });
    later(Math.max(t.end, 300) + 120, () => {
      idle(() => {
        if (clock.current.cur === job.to && job.to + 1 < scenesRef.current.length) setPre(job.to + 1);
      });
    });
  }, [cur, p.flightToGenres]);

  // Primeira cena: monta a seguinte e coleta os discos.
  useEffect(() => {
    const el = sections.current.get(0);
    if (el) spinners.current = { spins: [...el.querySelectorAll<HTMLElement>(".spin")], gsp: [] };
    spin.current.target = scenesRef.current[0]?.spin ?? 1;
    const id = setTimeout(() => idle(() => clock.current.cur === 0 && setPre(1)), 420);
    const pendingTimers = timers.current;
    return () => {
      clearTimeout(id);
      pendingTimers.forEach(clearTimeout);
    };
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

  // Relógio único: conta o tempo da cena, avança sozinho, enche as barras e gira os discos.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const still = reducedMotion();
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
      if (!still) {
        const s = spin.current;
        const goal = c.paused ? 0 : s.target;
        s.speed += (goal - s.speed) * Math.min(1, dt / 260);
        s.angle = (s.angle + s.speed * dt * 0.021) % 360;
        s.gangle += s.speed * dt * 0.021;
        const { spins, gsp } = spinners.current;
        for (const el of spins) el.style.transform = `rotate(${s.angle}deg)`;
        for (const g of gsp) g.el.style.transform = `rotate(${(s.gangle * g.k).toFixed(2)}deg)`;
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
      // Com um botão em foco, Espaço e Enter são dele (escolher o palpite, trocar a aba...).
      if ((e.key === " " || e.key === "Enter") && t instanceof HTMLElement && t.closest("button, a")) return;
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

  useEffect(() => {
    if (!debugHook) return;
    const w = window as typeof window & { __bb?: unknown };
    w.__bb = { go, applyBeat, pause: setPause, clock: clock.current };
    return () => {
      delete w.__bb;
    };
  }, [debugHook, go, applyBeat, setPause]);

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
    const x = ((e.clientX - r.left) / r.width) * 100;
    const y = ((e.clientY - r.top) / r.height) * 100;
    if (x > BACK_ZONE * 100) next(x, y);
    else back(x, y);
  };
  const onPointerCancel = () => {
    if (press.current?.timer) clearTimeout(press.current.timer);
    press.current = null;
    setPause(false);
  };

  const chromeScene = scenes[chromeIdx] ?? scenes[cur];
  const chromeTheme = themeOf(chromeScene);
  const logo = logoColorsFor(chromeTheme);
  const groups = progressGroups(scenes);
  const n = trackNumber(scenes, chromeIdx);
  const cat = n == null ? p.sides.hidden : p.track(p.sides[chromeScene.side], String(n).padStart(2, "0"));

  const phoneStyle = {
    "--cink": chromeTheme.ink,
    "--cacc": chromeTheme.acc,
    "--logo": logo.disc,
    "--logoink": logo.ink,
  } as CSSProperties;

  // Ordem no DOM: a próxima (escondida) por baixo, a velha no meio, a atual por cima.
  const layers: { index: number; beat: number; role: "pre" | "old" | "cur" }[] = [];
  if (pre != null && pre !== cur && pre !== old?.index && scenes[pre]) layers.push({ index: pre, beat: -1, role: "pre" });
  if (old && old.index !== cur && scenes[old.index]) layers.push({ index: old.index, beat: old.beat, role: "old" });
  layers.push({ index: cur, beat, role: "cur" });

  return (
    <div className={`bb ${dmMono.variable}`}>
      <section
        ref={phoneRef}
        className={`phone${paused ? " paused" : ""}`}
        style={phoneStyle}
        aria-label={p.label}
        aria-roledescription="stories"
        aria-describedby="bb-controls"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
      >
        <p id="bb-controls" className="sr-only">
          {p.controls}
        </p>
        <div className="stage" aria-live="polite">
          {layers.map(({ index, beat: k, role }) => (
            <SceneLayer
              key={index}
              index={index}
              scene={scenes[index]}
              beat={k}
              role={role}
              api={api}
              register={registerSection}
              registerTap={registerTap}
            />
          ))}
        </div>
        <div ref={fxRef} className="fx" aria-hidden="true" />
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
            {/* Botão de som só com o ícone: o nome da música não aparece (pode não querer no print). */}
            {onToggleSound && (
              <button
                type="button"
                className={`np btn${np ? " show" : ""}${muted ? " muted" : ""}`}
                onClick={onToggleSound}
                aria-pressed={!muted}
                aria-label={muted ? p.soundOn : p.soundOff}
              >
                <span className="eqm" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
              </button>
            )}
          </div>
          {/* Só o lado e a faixa: a marca e a prensagem ficam no cabeçalho das listas. */}
          <div className="hdl">
            <span>{cat}</span>
          </div>
        </div>
        <div className="pz" aria-hidden={!paused}>
          {p.paused}
        </div>
      </section>
    </div>
  );
}
