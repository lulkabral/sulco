"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowUpRightIcon } from "@/components/Icons";
import { useI18n } from "@/i18n/client";
import type { BeatbackCardId } from "@/lib/beatback/cards";
import type { BeatbackData } from "@/lib/beatback/loader";
import { sceneColorFrom } from "@/lib/beatback/scene-color";
import { sceneVinylColors } from "@/lib/beatback/scene-vinyls";
import type { YearPaletteProfile } from "@/lib/beatback/stats";
import { cardForScene, SCENE_THEME, type StorySceneId } from "@/lib/beatback/story-scenes";
import { STORY_TERRA, STORY_THEMES, type StoryTheme } from "@/lib/beatback/story-themes";
import { loadImage } from "@/lib/canvas/image";
import { formatNumber, formatPlays } from "@/lib/format";
import { coverUrl, thumbUrl } from "@/lib/grid/layout";
import { sampleCoverRgb, VINYL_GROOVES, VINYL_SHEEN } from "@/lib/vinyl-color";
import { CountUp } from "./CountUp";
import { SplatterVinyl } from "./SplatterVinyl";
import type { usePreviewAudio } from "./usePreviewAudio";

type Audio = ReturnType<typeof usePreviewAudio>;

type Props = {
  data: BeatbackData;
  palette: YearPaletteProfile;
  scenes: StorySceneId[];
  index: number;
  onIndex: (i: number) => void;
  audio: Audio;
  onOpenExport: (card: BeatbackCardId) => void;
};

/** Quanto tempo cada cena fica antes de avançar sozinha. */
const SCENE_MS = 9500;
/** Segurar o dedo por mais que isso pausa (em vez de contar como toque). */
const HOLD_MS = 220;
const VINYL = "#0B0A09";

/** Tira o número do capítulo dos rótulos antigos ("05 · 2025 → 2026" vira "2025 → 2026"). */
const plain = (s: string) => s.replace(/^\d{2}\s·\s/, "");
/** Atraso das entradas (mais espaçado: o movimento é calmo, cada coisa entra no seu tempo). */
const delay = (ms: number): CSSProperties => ({ animationDelay: `${Math.round(ms * 1.6)}ms` });

/**
 * Beatback 2026 em Stories de tela cheia (direção aprovada em 21/11/2026), com a identidade do sulco:
 * - uma ideia grande por cena, uma cor do sulco por cena (ou a cor da capa no artista e no álbum);
 * - o sulco do vinil como símbolo: anéis abrindo, disco saindo da capa, selos em forma de rótulo;
 * - a cena nova entra crescendo do centro, como o rótulo de um disco;
 * - tocar à direita avança, à esquerda volta, segurar pausa; setas, Espaço e M no teclado.
 * Celular: tela inteira. Computador: moldura 9:16 no meio da sala escura, com setas dos lados.
 */
export function BeatbackStory({ data, palette, scenes, index, onIndex, audio, onOpenExport }: Props) {
  const { t, href } = useI18n();
  const s = t.beatback.story;
  const [prev, setPrev] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [coverThemes, setCoverThemes] = useState<{ artist: StoryTheme; album: StoryTheme }>({
    artist: { ...STORY_THEMES.terra },
    album: { ...STORY_THEMES.room },
  });
  const downAt = useRef(0);
  const heldRef = useRef(false);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastIndex = useRef(index);
  /** Ponto onde a próxima cena começa a abrir (o toque; sem toque, o centro). */
  const [origin, setOrigin] = useState({ x: 50, y: 50 });

  const scene = scenes[index];
  const isLast = index === scenes.length - 1;
  const artist = data.topArtists[0] ?? null;
  const album = data.albumOfYear?.album ?? null;

  // Fundo das cenas do artista e do álbum: a cor da foto e da capa.
  useEffect(() => {
    let alive = true;
    const pick = async (url: string | null | undefined, base: StoryTheme): Promise<StoryTheme> => {
      if (!url) return base;
      const img = await loadImage(coverUrl(url, 300), 8000);
      const c = sceneColorFrom(img ? sampleCoverRgb(img) : null, base.bg);
      return { ...base, bg: c.bg, ink: c.ink, light: c.light };
    };
    Promise.all([pick(artist?.imageUrl, STORY_THEMES.terra), pick(album?.imageUrl, STORY_THEMES.room)]).then(
      ([a, b]) => {
        if (alive) setCoverThemes({ artist: a, album: b });
      },
    );
    return () => {
      alive = false;
    };
  }, [artist?.imageUrl, album?.imageUrl]);

  // A cena anterior fica por baixo enquanto a nova abre do centro.
  useEffect(() => {
    if (lastIndex.current !== index) {
      setPrev(lastIndex.current);
      lastIndex.current = index;
      setElapsed(0);
    }
  }, [index]);

  const go = (next: number) => {
    if (next < 0 || next >= scenes.length || next === index) return;
    onIndex(next);
  };

  // Relógio da cena: barrinha de progresso e avanço sozinho (a última fica parada).
  useEffect(() => {
    if (paused || isLast) return;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const tick = (now: number) => {
      acc += Math.min(120, now - last);
      last = now;
      if (acc >= SCENE_MS) {
        onIndex(Math.min(scenes.length - 1, index + 1));
        return;
      }
      setElapsed(acc);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paused, isLast, index, scenes.length, onIndex]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "ArrowRight") {
        setOrigin({ x: 50, y: 50 });
        go(index + 1);
      } else if (e.key === "ArrowLeft") {
        setOrigin({ x: 50, y: 50 });
        go(index - 1);
      }
      else if (e.key === " ") {
        e.preventDefault();
        setPaused((v) => !v);
      } else if (e.key === "m" || e.key === "M") audio.toggleMute();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Trava a rolagem da página por trás enquanto os Stories estão abertos.
  useEffect(() => {
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = old;
    };
  }, []);

  const interactive = (el: EventTarget | null) => el instanceof HTMLElement && Boolean(el.closest("a, button"));

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (interactive(e.target)) return;
    downAt.current = performance.now();
    heldRef.current = false;
    holdTimer.current = setTimeout(() => {
      heldRef.current = true;
      setPaused(true);
    }, HOLD_MS);
  };
  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    if (interactive(e.target) || downAt.current === 0) return;
    downAt.current = 0;
    if (heldRef.current) {
      heldRef.current = false;
      setPaused(false);
      return;
    }
    const box = e.currentTarget.getBoundingClientRect();
    setOrigin({ x: ((e.clientX - box.left) / box.width) * 100, y: ((e.clientY - box.top) / box.height) * 100 });
    if (e.clientX - box.left < box.width * 0.3) go(index - 1);
    else go(index + 1);
  };

  const themeOf = (id: StorySceneId): StoryTheme =>
    id === "artist" ? coverThemes.artist : id === "album" ? coverThemes.album : STORY_THEMES[SCENE_THEME[id]];

  // Vinil colorido de cada cena (as cores dos discos coloridos do site), sem repetir vizinhas.
  const bgKey = scenes.map((id) => themeOf(id).bg).join(",");
  const vinyls = useMemo(() => sceneVinylColors(bgKey.split(","), data.user.username), [bgKey, data.user.username]);

  const render = (i: number): ReactNode => {
    const id = scenes[i];
    const th = { ...themeOf(id), vinyl: vinyls[i] };
    return (
      <>
        {AMBIENT_SPOT[id] && <AmbientVinyl color={th.vinyl} hole={th.bg} spot={AMBIENT_SPOT[id]} />}
        <div className="relative h-full">{renderScene(id, th)}</div>
      </>
    );
  };

  const renderScene = (id: StorySceneId, th: SceneTheme): ReactNode => {
    switch (id) {
      case "opening":
        return <Opening data={data} palette={palette} th={th} />;
      case "total":
        return <Total data={data} th={th} />;
      case "quarters":
        return <Quarters data={data} th={th} />;
      case "stack":
        return <Stack data={data} th={th} />;
      case "duel":
        return <Duel data={data} th={th} />;
      case "dna":
        return <Dna data={data} th={th} />;
      case "genres":
        return <Genres data={data} th={th} />;
      case "artist":
        return <Artist data={data} th={th} />;
      case "topArtists":
        return <TopArtists data={data} th={th} />;
      case "album":
        return <Album data={data} th={th} />;
      case "topTracks":
        return <TopTracks data={data} th={th} playing={audio.playing ? audio.activePreview?.title ?? null : null} />;
      case "backsleeve":
        return <Backsleeve data={data} palette={palette} th={th} onReplay={() => onIndex(0)} onExport={() => onOpenExport("backsleeve")} />;
    }
  };

  const th = themeOf(scene);
  const chrome = { color: th.ink };
  const roundBtn = "pointer-events-auto flex size-9 shrink-0 items-center justify-center rounded-full bg-current/12 transition hover:bg-current/20";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center gap-4 bg-[#0B0A09] sm:p-6">
      <button
        type="button"
        onClick={() => go(index - 1)}
        disabled={index === 0}
        aria-label={t.beatback.nav.prev}
        className="hidden size-12 items-center justify-center rounded-full border border-white/15 text-white/80 transition hover:border-white/40 disabled:opacity-25 sm:flex"
      >
        ←
      </button>

      <div
        role="region"
        aria-label={t.beatback.meta.userTitle(data.user.username)}
        className="relative h-full w-full touch-pan-y select-none overflow-hidden sm:aspect-[9/16] sm:h-[min(92vh,920px)] sm:w-auto sm:rounded-[28px] sm:shadow-2xl sm:shadow-black/60"
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerCancel={() => {
          if (holdTimer.current) clearTimeout(holdTimer.current);
          setPaused(false);
        }}
      >
        {prev !== null && prev !== index && scenes[prev] && (
          <div key={`prev-${prev}`} className="absolute inset-0 isolate z-0 overflow-hidden" style={{ background: themeOf(scenes[prev]).bg, color: themeOf(scenes[prev]).ink }}>
            {render(prev)}
          </div>
        )}
        {/* Troca de cena: anéis nas cores do vinil e do destaque abrem do ponto tocado,
            como os sulcos de um disco, e a cena nova vem por último. */}
        <div
          key={`scene-${index}`}
          className="absolute inset-0 isolate z-[1]"
          style={{ ["--rx" as string]: `${origin.x}%`, ["--ry" as string]: `${origin.y}%` }}
        >
          <div aria-hidden className="absolute inset-0 motion-safe:animate-label-reveal" style={{ background: vinyls[index] }} />
          <div aria-hidden className="absolute inset-0 motion-safe:animate-label-reveal" style={{ background: th.accent, ...delay(200) }} />
          <div
            className="absolute inset-0 overflow-hidden motion-safe:animate-label-reveal"
            style={{ background: th.bg, color: th.ink, ...delay(400) }}
            onAnimationEnd={(e) => {
              if (e.target === e.currentTarget) setPrev(null);
            }}
          >
            {render(index)}
          </div>
        </div>

        {/* Topo: barrinhas, @, som, baixar e fechar. */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 px-3 pt-3" style={chrome}>
          <div className="flex gap-1">
            {scenes.map((id, i) => (
              <div key={id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-current/25">
                <div
                  className="h-full rounded-full bg-current"
                  style={{ width: i < index ? "100%" : i > index ? "0%" : isLast ? "100%" : `${(elapsed / SCENE_MS) * 100}%` }}
                />
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-xs font-semibold tracking-[0.04em]">@{data.user.username}</span>
            {audio.hasAudio && (
              <button
                type="button"
                onClick={audio.toggleMute}
                aria-label={audio.muted ? t.beatback.audio.unmute : t.beatback.audio.mute}
                className="pointer-events-auto flex h-9 max-w-[46%] items-center gap-2 rounded-full bg-current/12 pl-3 pr-3.5 transition hover:bg-current/20"
              >
                {audio.playing ? (
                  <span aria-hidden className="inline-flex h-3 items-end gap-[2px]">
                    {[0, 180, 360].map((d) => (
                      <span key={d} className="h-full w-[2px] origin-bottom rounded-full bg-current motion-safe:animate-eq-wave" style={delay(d)} />
                    ))}
                  </span>
                ) : (
                  <span aria-hidden className="text-xs">♪̸</span>
                )}
                {audio.activePreview && <span className="truncate text-[10px] font-medium">{audio.activePreview.title}</span>}
              </button>
            )}
            <button type="button" onClick={() => onOpenExport(cardForScene(scene))} aria-label={s.exportScene} className={roundBtn}>
              <span aria-hidden>↓</span>
            </button>
            <Link href={href("/beatback")} aria-label={s.close} className={roundBtn}>
              <span aria-hidden className="text-lg leading-none">×</span>
            </Link>
          </div>
        </div>

        {paused && (
          <span className="pointer-events-none absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/45 px-4 py-2 text-xs text-white" aria-hidden>
            ❚❚
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={() => go(index + 1)}
        disabled={isLast}
        aria-label={t.beatback.nav.next}
        className="hidden size-12 items-center justify-center rounded-full border border-white/15 text-white/80 transition hover:border-white/40 disabled:opacity-25 sm:flex"
      >
        →
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ peças comuns */

/** Tema da cena + a cor do vinil colorido dela. */
type SceneTheme = StoryTheme & { vinyl: string };
type SceneProps = { data: BeatbackData; th: SceneTheme };

/** Onde fica o vinil de fundo em cada cena (nas cenas com disco grande no meio, nenhum). */
const AMBIENT_SPOT: Partial<Record<StorySceneId, CSSProperties>> = {
  quarters: { top: "-16%", right: "-38%" },
  stack: { top: "-12%", left: "-42%" },
  dna: { top: "-18%", right: "-34%" },
  topArtists: { top: "-14%", left: "-40%" },
  topTracks: { top: "-16%", right: "-36%" },
  backsleeve: { bottom: "18%", right: "-58%" },
};

/** Vinil colorido grande na borda da cena: gira e flutua devagar (a cena parece viva). */
function AmbientVinyl({ color, hole, spot }: { color: string; hole: string; spot: CSSProperties }) {
  return (
    <div aria-hidden className="pointer-events-none absolute aspect-square w-[78%] motion-safe:animate-drift" style={spot}>
      <div className="relative size-full rounded-full shadow-[0_30px_80px_rgba(0,0,0,0.35)] motion-safe:animate-spin-slow" style={{ backgroundColor: color, backgroundImage: VINYL_GROOVES }}>
        <span className="absolute inset-0 rounded-full" style={{ background: VINYL_SHEEN }} />
        <span className="absolute inset-[34%] rounded-full" style={{ background: hole }} />
        <span className="absolute inset-[48.5%] rounded-full" style={{ background: color }} />
      </div>
    </div>
  );
}

/** Moldura de cena: espaço do topo (barrinhas), arte no meio, texto embaixo. */
function Frame({ art, children, artClass = "" }: { art?: ReactNode; children: ReactNode; artClass?: string }) {
  return (
    <div className="flex h-full flex-col px-6 pb-9 pt-24">
      {art && <div className={`relative flex min-h-0 flex-1 items-center justify-center ${artClass}`}>{art}</div>}
      <div className={art ? "" : "flex flex-1 flex-col justify-end"}>{children}</div>
    </div>
  );
}

function Eyebrow({ children, ms = 250, color }: { children: ReactNode; ms?: number; color?: string }) {
  return (
    <p className="text-xs font-semibold tracking-[0.14em] uppercase motion-safe:animate-beat-up" style={{ ...delay(ms), color }}>
      {children}
    </p>
  );
}

/** Título enorme que sobe de trás de uma linha. */
function Big({ children, ms = 380, size = "text-[clamp(2.6rem,13vw,4.4rem)]" }: { children: ReactNode; ms?: number; size?: string }) {
  return (
    <h2 className={`mt-2 overflow-hidden pb-1 ${size} leading-[0.92] font-extrabold tracking-[-0.05em] break-words`}>
      <span className="block motion-safe:animate-title-in" style={delay(ms)}>
        {children}
      </span>
    </h2>
  );
}

function Line({ children, ms = 650, strong = false }: { children: ReactNode; ms?: number; strong?: boolean }) {
  return (
    <p className={`mt-2 motion-safe:animate-beat-up ${strong ? "text-lg font-semibold" : "text-base opacity-80"}`} style={delay(ms)}>
      {children}
    </p>
  );
}

/** Vinil preto com uma imagem no rótulo, girando devagar. */
function Record({
  img,
  label = 52,
  className = "",
  center,
  labelColor,
  color,
}: {
  img: string | null;
  label?: number;
  className?: string;
  center?: string;
  /** Cor do rótulo quando não há imagem. */
  labelColor?: string;
  /** Vinil colorido (sem isso, preto). */
  color?: string;
}) {
  const inset = (100 - label) / 2;
  return (
    <div className={`relative aspect-square rounded-full shadow-[0_30px_60px_rgba(0,0,0,0.45)] motion-safe:animate-spin-slow ${className}`} style={{ backgroundColor: color ?? VINYL, backgroundImage: VINYL_GROOVES }}>
      <span className="absolute inset-0 rounded-full" style={{ background: VINYL_SHEEN }} />
      {img ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={img} alt="" draggable={false} className="absolute rounded-full object-cover" style={{ inset: `${inset}%`, width: `${label}%`, height: `${label}%` }} />
      ) : (
        labelColor && <span className="absolute rounded-full" style={{ inset: `${inset}%`, background: labelColor }} />
      )}
      <span className="absolute inset-[48.5%] rounded-full" style={{ background: center ?? VINYL }} />
    </div>
  );
}

/** Selo redondo, como rótulo de disco, que entra girando. */
function Badge({ children, th, className = "", ms = 650 }: { children: ReactNode; th: StoryTheme; className?: string; ms?: number }) {
  return (
    <span
      className={`absolute flex items-center justify-center rounded-full text-center shadow-lg motion-safe:animate-pop ${className}`}
      style={{ background: th.accent, color: th.accentInk, ...delay(ms) }}
    >
      <span className="absolute inset-[7%] rounded-full border border-current/30" />
      {children}
    </span>
  );
}

/** Anéis do sulco abrindo do centro (fundo de cena). */
function Grooves({ colors, count = 4 }: { colors: string[]; count?: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, k) => (
        <span
          key={k}
          aria-hidden
          className="absolute aspect-square w-[150%] rounded-full border-2 motion-safe:animate-groove-out"
          style={{ borderColor: colors[k % colors.length], animationDelay: `${k * 0.8}s` }}
        />
      ))}
    </>
  );
}

/**
 * Capa de LP com o disco saindo devagar de dentro dela (como tirar o vinil da capa).
 * O par fica centralizado; `record` é o disco (colorido, splatter...), `out` quanto ele sai (%).
 */
function SleeveAndRecord({
  sleeve,
  record,
  width = "w-[min(58vw,260px)]",
  out = 46,
  ms = 300,
  badge,
}: {
  sleeve: string | null;
  record: ReactNode;
  width?: string;
  out?: number;
  ms?: number;
  badge?: ReactNode;
}) {
  return (
    <div className={`relative aspect-square ${width}`} style={{ transform: `translateX(-${out / 2}%)` }}>
      <div className="absolute inset-[3%] motion-safe:animate-sleeve-slide" style={{ ...delay(ms), ["--sleeve-out" as string]: `${out}%`, transform: `translateX(${out}%)` }}>
        {record}
      </div>
      <div className="relative z-10 size-full overflow-hidden rounded-[4px] bg-black/25 shadow-[8px_14px_34px_rgba(0,0,0,0.5)] motion-safe:animate-beat-up" style={delay(ms - 150)}>
        {sleeve && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={sleeve} alt="" draggable={false} className="size-full object-cover" />
        )}
      </div>
      {badge}
    </div>
  );
}

/** Capa do álbum mais ouvido de um artista no ano (para a capa ao lado do disco). */
function albumCoverOf(data: BeatbackData, artist: string): string | null {
  const hit = data.topAlbums.find((al) => al.artist.toLowerCase() === artist.toLowerCase() && al.imageUrl);
  return hit?.imageUrl ? coverUrl(hit.imageUrl, 600) : null;
}

/* ------------------------------------------------------------------ cenas */

function Opening({ data, palette, th }: SceneProps & { palette: YearPaletteProfile }) {
  const { t } = useI18n();
  const s = t.beatback.story;
  const lead = data.albumOfYear?.album.imageUrl ?? data.topAlbums[0]?.imageUrl ?? null;
  return (
    <Frame
      art={
        <>
          <Grooves colors={[th.accent, th.vinyl]} />
          <SleeveAndRecord
            sleeve={lead ? coverUrl(lead, 600) : null}
            ms={350}
            record={
              <SplatterVinyl
                swatches={palette.swatches}
                seed={data.user.username}
                centerCoverUrl={lead ? coverUrl(lead, 300) : null}
                className="size-full drop-shadow-[0_24px_40px_rgba(0,0,0,0.55)]"
              />
            }
          />
        </>
      }
    >
      <Eyebrow ms={400} color={th.accent}>
        {s.openingEyebrow(data.user.username)}
      </Eyebrow>
      <h2 className="mt-3 text-[clamp(3rem,15vw,4.6rem)] leading-[0.9] font-extrabold tracking-[-0.05em]">
        <span className="block overflow-hidden">
          <span className="block motion-safe:animate-title-in" style={delay(500)}>
            {s.openingTitle}
          </span>
        </span>
        <span className="block overflow-hidden pb-1">
          <span className="block motion-safe:animate-title-in" style={delay(620)}>
            {s.openingTitleEnd}
            <span style={{ color: th.accent }}>.</span>
          </span>
        </span>
      </h2>
      <Line ms={900}>{s.openingLine}</Line>
      <p className="mt-5 text-[11px] font-medium tracking-[0.1em] uppercase opacity-50">{s.tapHint} →</p>
    </Frame>
  );
}

/** O número do ano, enorme, com um disco gigante saindo pela borda. */
function Total({ data, th }: SceneProps) {
  const { lang, t } = useI18n();
  const s = t.beatback.story;
  return (
    <div className="relative h-full overflow-hidden">
      <div
        aria-hidden
        className="absolute -bottom-[38%] -right-[45%] aspect-square w-[130%] rounded-full motion-safe:animate-spin-slow"
        style={{ backgroundColor: th.vinyl, backgroundImage: VINYL_GROOVES }}
      >
        <span className="absolute inset-0 rounded-full" style={{ background: VINYL_SHEEN }} />
        <span className="absolute inset-[34%] rounded-full" style={{ background: th.bg }} />
        <span className="absolute inset-[48.5%] rounded-full" style={{ background: th.vinyl }} />
      </div>
      <Frame>
        <div className="mb-auto" />
        <Eyebrow>{s.totalEyebrow}</Eyebrow>
        <div className="mt-2 overflow-hidden">
          <p className="text-[clamp(3.6rem,21vw,7rem)] leading-[0.88] font-bold tracking-[-0.05em] tabular-nums motion-safe:animate-title-in" style={delay(380)}>
            <CountUp value={data.totals.plays} format={(n) => formatNumber(n, lang)} durationMs={1400} />
          </p>
        </div>
        <Line strong ms={600}>
          {s.totalUnit}
        </Line>
        <Line ms={800}>{s.totalLine(formatNumber(data.minutes, lang), formatNumber(data.vinylStack.days, lang))}</Line>
        <div className="h-[34vh] max-h-[300px]" />
      </Frame>
    </div>
  );
}

/** As 4 fases do ano como uma linha do tempo com fotos redondas. */
function Quarters({ data, th }: SceneProps) {
  const { t } = useI18n();
  const q = t.beatback.slides.quarters;
  const list = data.quarters.quarters;
  const active = list.filter((x) => x.totalPlays > 0 && x.topArtist);
  const first = active[0]?.topArtist?.name ?? null;
  const lastName = active.at(-1)?.topArtist?.name ?? null;
  const story =
    first && lastName
      ? first.toLowerCase() === lastName.toLowerCase()
        ? q.storySteady(first)
        : q.storyShift(first, lastName)
      : q.trajectories[data.quarters.trajectory];
  return (
    <Frame>
      <Eyebrow color={th.accent}>{plain(q.eyebrow)}</Eyebrow>
      <Big size="text-[clamp(2.2rem,11vw,3.6rem)]">{t.beatback.story.quartersTitle}</Big>
      <ol className="relative mt-6 space-y-4">
        <span aria-hidden className="absolute bottom-6 left-7 top-6 w-px bg-current/25" />
        {list.map((x, i) => {
          const cover = data.quarters.covers[x.id];
          return (
            <li key={x.id} className="relative flex items-center gap-4 motion-safe:animate-beat-up" style={delay(500 + i * 140)}>
              <span className="relative size-14 shrink-0 overflow-hidden rounded-full ring-2" style={{ background: VINYL, ["--tw-ring-color" as string]: x.isPeak ? th.accent : "transparent" }}>
                {cover && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={thumbUrl(cover)} alt="" draggable={false} className="size-full object-cover" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-medium tracking-[0.1em] uppercase opacity-70">{q.labels[x.id]}</span>
                <span className="block truncate text-xl font-extrabold tracking-[-0.02em]">{x.topArtist?.name ?? q.noData}</span>
              </span>
              {x.isPeak && (
                <span className="shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase" style={{ background: th.accent, color: th.accentInk }}>
                  {q.peakBadge}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <Line ms={1100}>{story}</Line>
    </Frame>
  );
}

/** A pilha de LPs: a torre crescendo de baixo para cima e o número grande embaixo. */
function Stack({ data, th }: SceneProps) {
  const { lang, t } = useI18n();
  const st = t.beatback.slides.stack;
  const vs = data.vinylStack;
  const layers = Math.max(6, Math.min(18, Math.round(vs.lps / 12) + 6));
  return (
    <Frame
      artClass="items-end"
      art={
        // Discos vistos de lado, empilhando de baixo para cima.
        <div aria-hidden className="flex w-[64%] max-w-[260px] flex-col-reverse items-center gap-[5px]">
          {Array.from({ length: layers }, (_, i) => (
            <span
              key={i}
              className="h-[11px] rounded-full motion-safe:animate-tower-drop"
              style={{
                width: `${84 + ((i * 37) % 16)}%`,
                background: i % 3 === 0 ? "#FFF9F2" : i % 3 === 1 ? VINYL : "#E8A13A",
                ...delay(250 + i * 60),
              }}
            />
          ))}
        </div>
      }
    >
      <div className="mt-6 flex items-end gap-3">
        <div className="overflow-hidden">
          <p className="text-[clamp(4rem,24vw,7.5rem)] leading-[0.85] font-bold tracking-[-0.05em] tabular-nums motion-safe:animate-title-in" style={delay(380)}>
            <CountUp value={vs.lps} format={(n) => formatNumber(n, lang)} durationMs={1200} />
          </p>
        </div>
        <p className="pb-2 text-sm font-semibold uppercase tracking-[0.12em] motion-safe:animate-beat-up" style={{ ...delay(550), color: th.ink }}>
          {st.lpsBare}
        </p>
      </div>
      <Eyebrow ms={500}>{t.beatback.story.stackEyebrow}</Eyebrow>
      <Line strong ms={700}>
        {st.tiers[vs.tier]}
      </Line>
      <Line ms={850}>{st.stackNote(formatNumber(vs.lps, lang), `${formatNumber(vs.heightCm, lang)} cm`, formatNumber(vs.weightKg, lang))}</Line>
    </Frame>
  );
}

/** 2025 → 2026: um único destaque (a estreia do ano ou quem ficou com a coroa). */
function Duel({ data, th }: SceneProps) {
  const { lang, t } = useI18n();
  const d = t.beatback.slides.duel;
  const duel = data.yearDuel;
  if (!duel) return null;
  const br = duel.breakout;
  const crown = duel.crown;
  const name0 = br ? br.name : crown.type === "loyal" ? crown.artist : crown.toArtist;
  // Sem capa própria: usa a foto do artista no Top do ano, se houver.
  const img =
    (br ? duel.breakoutCover : duel.crownFromCover) ??
    data.topArtists.find((a) => a.name.toLowerCase() === name0.toLowerCase())?.imageUrl ??
    null;
  const label = br ? d.breakoutLabel : crown.type === "loyal" ? d.loyalLabel : d.handoffLabel;
  const name = name0;
  const line = br
    ? br.rank2025 === null
      ? d.breakoutNew(br.rank2026)
      : d.breakoutClimb(br.rank2025, br.rank2026)
    : crown.type === "loyal"
      ? d.loyalLine(crown.artist)
      : d.handoffLine(crown.fromArtist, crown.toArtist);
  return (
    <Frame
      art={
        <SleeveAndRecord
          sleeve={albumCoverOf(data, name0) ?? (img ? coverUrl(img, 600) : null)}
          width="w-[min(58vw,260px)]"
          record={<Record img={img ? coverUrl(img, 300) : null} labelColor={th.accent} color={th.vinyl} className="size-full" />}
          badge={
            <Badge th={th} className="-left-5 -top-5 z-20 size-20 rotate-[-10deg]" ms={900}>
              <span className="text-xs font-bold leading-tight tabular-nums">
                2025
                <br />→ 2026
              </span>
            </Badge>
          }
        />
      }
    >
      <Eyebrow color={th.accent}>{label}</Eyebrow>
      <Big>{name}</Big>
      <Line strong>{line}</Line>
      {duel.newArtistsPct > 0 && <Line ms={850}>{d.freshValue(Math.round(duel.newArtistsPct))}</Line>}
      <p className="sr-only">{formatNumber(duel.deltaPct, lang)}</p>
    </Frame>
  );
}

/** O tipo de ouvinte: o nome enorme e o equalizador do ano como desenho. */
function Dna({ data, th }: SceneProps) {
  const { t } = useI18n();
  const dna = t.beatback.slides.dna;
  const eq = data.equalizer;
  const arch = dna.archetypes[eq.archetype];
  const bars = [
    { key: "obsession", label: dna.bars.obsession, v: eq.bars.obsession },
    { key: "digging", label: dna.bars.digging, v: eq.bars.digging },
    { key: "albumFocus", label: dna.bars.albumFocus, v: eq.bars.albumFocus },
    { key: "discovery", label: dna.bars.discovery, v: eq.bars.discovery },
  ];
  return (
    <Frame
      art={
        <div className="flex h-[min(42vh,320px)] w-full items-end justify-center gap-5">
          {bars.map((b, i) => (
            <div key={b.key} className="flex h-full w-14 flex-col items-center justify-end gap-2">
              <span
                className="w-full origin-bottom rounded-t-full motion-safe:animate-bar-rise"
                style={{ height: `${Math.max(12, Math.min(100, b.v))}%`, background: i === 0 ? th.accent : "currentColor", opacity: i === 0 ? 1 : 0.85, ...delay(300 + i * 120) }}
              />
              <span className="text-[9px] font-semibold tracking-[0.08em] uppercase opacity-70">{b.label}</span>
            </div>
          ))}
        </div>
      }
    >
      <Eyebrow color={th.accent}>{plain(dna.eyebrow)}</Eyebrow>
      <Big>{arch.name}</Big>
      <Line>{arch.line}</Line>
    </Frame>
  );
}

/**
 * Gênero do ano: o nome dele repetido em fileiras enormes deslizando atrás (uma cheia, uma
 * só no contorno, em sentidos alternados) e, na frente, o nome grande e os gêneros seguintes.
 */
function Genres({ data, th }: SceneProps) {
  const { t } = useI18n();
  const s = t.beatback.story;
  const list = data.genres ?? [];
  const top = list[0];
  if (!top) return null;
  const rows = 7;
  const word = `${top.name} · `.repeat(4);
  return (
    <div className="relative h-full overflow-hidden">
      <div aria-hidden className="absolute inset-x-0 top-[9%] flex flex-col gap-1 opacity-90">
        {Array.from({ length: rows }, (_, r) => (
          <div
            key={r}
            className="flex w-max whitespace-nowrap text-[clamp(3.4rem,17vw,5.6rem)] leading-[0.95] font-extrabold tracking-[-0.05em] lowercase motion-safe:animate-type-row"
            style={{
              ["--row-duration" as string]: `${30 + r * 6}s`,
              animationDirection: r % 2 ? "reverse" : "normal",
              color: r % 2 ? "transparent" : th.accent,
              WebkitTextStroke: r % 2 ? `2px ${th.accent}` : undefined,
              opacity: r === 2 ? 1 : 0.22 + (r % 3) * 0.12,
            }}
          >
            <span>{word}</span>
            <span>{word}</span>
          </div>
        ))}
      </div>
      <Frame>
        <div className="mb-auto" />
        <Eyebrow>{s.genresEyebrow}</Eyebrow>
        <Big size="text-[clamp(3rem,16vw,5rem)]">
          <span className="lowercase">{top.name}</span>
        </Big>
        {list.length > 1 && (
          <div className="mt-4 motion-safe:animate-beat-up" style={delay(700)}>
            <p className="text-[11px] font-semibold tracking-[0.12em] uppercase opacity-70">{s.genresNext}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {list.slice(1, 5).map((g) => (
                <span key={g.name} className="rounded-full px-3.5 py-1.5 text-sm font-bold lowercase" style={{ background: th.accent, color: th.accentInk }}>
                  {g.name}
                </span>
              ))}
            </div>
          </div>
        )}
      </Frame>
    </div>
  );
}

/** Artista do ano: a foto vira o rótulo de um vinil grande, com o selo "nº 1". */
function Artist({ data, th }: SceneProps) {
  const { lang, t } = useI18n();
  const s = t.beatback.story;
  const a = data.topArtists[0];
  if (!a) return null;
  const share = data.obsessions.oneInEvery;
  return (
    <Frame
      art={
        <SleeveAndRecord
          sleeve={albumCoverOf(data, a.name) ?? (a.imageUrl ? coverUrl(a.imageUrl, 600) : null)}
          width="w-[min(60vw,270px)]"
          record={<Record img={a.imageUrl ? coverUrl(a.imageUrl, 600) : null} label={52} color={th.vinyl} className="size-full" />}
          badge={
            <Badge th={{ ...th, accent: STORY_THEMES.room.accent, accentInk: STORY_THEMES.room.accentInk }} className="-left-5 -top-5 z-20 size-20 rotate-[-12deg]" ms={900}>
              <span className="text-xl font-extrabold tracking-[-0.04em]">{s.artistBadge}</span>
            </Badge>
          }
        />
      }
    >
      <Eyebrow>{s.artistEyebrow}</Eyebrow>
      <Big>{a.name}</Big>
      <Line strong>{formatPlays(a.playcount, lang)}</Line>
      {share && <Line ms={820}>{s.artistShare(share)}</Line>}
    </Frame>
  );
}

/** Lado A: os 5 artistas, lista grande e simples. */
function TopArtists({ data, th }: SceneProps) {
  const { lang, t } = useI18n();
  const s = t.beatback.story;
  return (
    <Frame>
      <Eyebrow color={th.accent}>{s.topArtistsEyebrow}</Eyebrow>
      <Big size="text-[clamp(2.2rem,11vw,3.6rem)]">{s.topArtistsTitle}</Big>
      <ol className="mt-6 space-y-3.5">
        {data.topArtists.slice(0, 5).map((a, i) => (
          <li key={a.name} className="flex items-center gap-4 motion-safe:animate-beat-up" style={delay(450 + i * 110)}>
            <span className="w-7 shrink-0 text-2xl font-bold tabular-nums" style={{ color: th.accent }}>
              {i + 1}
            </span>
            <span className={`shrink-0 overflow-hidden rounded-full ${i === 0 ? "size-16" : "size-12"}`} style={{ background: VINYL }}>
              {a.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={thumbUrl(a.imageUrl)} alt="" draggable={false} className="size-full object-cover" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className={`block truncate font-extrabold tracking-[-0.02em] ${i === 0 ? "text-2xl" : "text-xl"}`}>{a.name}</span>
              <span className="block text-[11px] font-medium tabular-nums opacity-65">{formatPlays(a.playcount, lang)}</span>
            </span>
          </li>
        ))}
      </ol>
    </Frame>
  );
}

/** Álbum do ano: o disco sai de trás da capa e fica girando. */
function Album({ data, th }: SceneProps) {
  const { lang, t } = useI18n();
  const s = t.beatback.story;
  const lead = data.albumOfYear;
  if (!lead) return null;
  const img = lead.album.imageUrl ? coverUrl(lead.album.imageUrl, 600) : null;
  return (
    <Frame
      art={
        <SleeveAndRecord sleeve={img} width="w-[min(62vw,280px)]" record={<Record img={img} label={34} color={th.vinyl} className="size-full" center={th.bg} />} />
      }
    >
      <Eyebrow>{s.albumEyebrow}</Eyebrow>
      <Big size="text-[clamp(2.3rem,11vw,4rem)]">{lead.album.name}</Big>
      <Line strong ms={600}>
        {lead.album.artist}
      </Line>
      <div className="mt-4 flex flex-wrap items-center gap-2 motion-safe:animate-beat-up" style={delay(800)}>
        <span className="rounded-full bg-current/15 px-3 py-1.5 text-xs font-semibold tabular-nums">
          <span style={{ color: th.ink }}>{formatPlays(lead.album.playcount, lang)}</span>
        </span>
        {lead.fullListens ? (
          <span className="rounded-full px-3 py-1.5 text-xs font-semibold tabular-nums" style={{ background: STORY_THEMES.room.accent, color: STORY_THEMES.room.accentInk }}>
            {s.albumSpins(formatNumber(lead.fullListens, lang))}
          </span>
        ) : null}
      </div>
    </Frame>
  );
}

/** Lado B: as 5 músicas; a que está tocando ganha o equalizador. */
function TopTracks({ data, th, playing }: SceneProps & { playing: string | null }) {
  const { lang, t } = useI18n();
  const s = t.beatback.story;
  return (
    <Frame>
      <Eyebrow color={th.accent}>{s.topTracksEyebrow}</Eyebrow>
      <Big size="text-[clamp(2.2rem,11vw,3.6rem)]">{s.topTracksTitle}</Big>
      <ol className="mt-6 space-y-4">
        {data.topTracks.slice(0, 5).map((tr, i) => {
          const now = playing !== null && playing.toLowerCase() === tr.name.toLowerCase();
          return (
            <li key={`${tr.name}-${tr.artist}`} className="flex items-baseline gap-4 motion-safe:animate-beat-up" style={delay(450 + i * 110)}>
              <span className="w-7 shrink-0 text-2xl font-bold tabular-nums" style={{ color: th.accent }}>
                {i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xl font-extrabold tracking-[-0.02em]">{tr.name}</span>
                <span className="block truncate text-sm opacity-70">
                  {tr.artist} · <span className="tabular-nums">{formatPlays(tr.playcount, lang)}</span>
                </span>
              </span>
              {now && (
                <span className="flex shrink-0 items-center gap-1.5 text-[10px] font-semibold uppercase" style={{ color: th.accent }}>
                  <span aria-hidden className="inline-flex h-3 items-end gap-[2px]">
                    {[0, 180, 360].map((d) => (
                      <span key={d} className="h-full w-[2px] origin-bottom rounded-full bg-current motion-safe:animate-eq-wave" style={delay(d)} />
                    ))}
                  </span>
                  {s.nowPlaying}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </Frame>
  );
}

/** Contracapa: o resumo para guardar e as ações finais. */
function Backsleeve({
  data,
  palette,
  th,
  onReplay,
  onExport,
}: SceneProps & { palette: YearPaletteProfile; onReplay: () => void; onExport: () => void }) {
  const { lang, t, href } = useI18n();
  const b = t.beatback.slides.backsleeve;
  const nav = t.beatback.nav;
  const user = encodeURIComponent(data.user.username);
  const genre = data.genres?.[0]?.name ?? null;
  const lead = data.albumOfYear?.album.imageUrl ?? null;
  const pill = "rounded-full bg-current/10 px-3 py-2 text-center text-xs font-bold transition hover:bg-current/20";
  return (
    <div className="flex h-full flex-col overflow-y-auto px-6 pb-8 pt-24">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Eyebrow color={th.accent}>{plain(b.eyebrow)}</Eyebrow>
          <Big size="text-[clamp(2.4rem,12vw,3.8rem)]">{b.title}</Big>
          <p className="text-sm font-medium opacity-70">@{data.user.username}</p>
        </div>
        <div className="shrink-0 motion-safe:animate-pop" style={delay(300)}>
          <SplatterVinyl swatches={palette.swatches} seed={data.user.username} centerCoverUrl={lead ? coverUrl(lead, 300) : null} className="size-24" />
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-5 motion-safe:animate-beat-up" style={delay(500)}>
        <div className="min-w-0">
          <p className="text-[10px] font-semibold tracking-[0.12em] uppercase" style={{ color: th.accent }}>
            {b.sideA}
          </p>
          <ol className="mt-2 space-y-1 text-sm font-semibold">
            {data.topArtists.slice(0, 5).map((a, i) => (
              <li key={a.name} className="truncate">
                <span className="mr-1.5 tabular-nums opacity-50">{i + 1}</span>
                {a.name}
              </li>
            ))}
          </ol>
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-semibold tracking-[0.12em] uppercase" style={{ color: th.accent }}>
            {b.sideB}
          </p>
          <ol className="mt-2 space-y-1 text-sm font-semibold">
            {data.topTracks.slice(0, 5).map((tr, i) => (
              <li key={`${tr.name}-${i}`} className="truncate">
                <span className="mr-1.5 tabular-nums opacity-50">{i + 1}</span>
                {tr.name}
              </li>
            ))}
          </ol>
        </div>
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-x-5 gap-y-3 border-t border-current/15 pt-4 motion-safe:animate-beat-up" style={delay(650)}>
        {[
          [b.specScrobbles, formatNumber(data.totals.plays, lang)],
          [b.specLps, formatNumber(data.vinylStack.lps, lang)],
          [b.specArchetype, t.beatback.slides.dna.archetypes[data.equalizer.archetype].name],
          ...(genre ? [[b.specGenre, genre]] : []),
        ].map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-[10px] font-semibold tracking-[0.1em] uppercase opacity-60">{k}</dt>
            <dd className="truncate text-base font-extrabold">{v}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-auto space-y-2.5 pt-6 motion-safe:animate-beat-up" style={delay(800)}>
        <button
          type="button"
          onClick={onExport}
          className="w-full rounded-full py-3.5 text-base font-extrabold transition hover:brightness-110"
          style={{ background: th.accent, color: th.accentInk }}
        >
          {t.beatback.export.openStudio} ↓
        </button>
        <Link href={href(`/beatback/b2b?a=${user}`)} className="block w-full rounded-full py-3 text-center text-sm font-extrabold transition hover:brightness-110" style={{ background: STORY_TERRA, color: "#FFF9F2" }}>
          {nav.b2bCta}
        </Link>
        <div className="grid grid-cols-3 gap-2">
          <Link href={href(`/u/${user}?tab=grade&period=${data.year}`)} className={pill}>
            {nav.gridCta}
          </Link>
          <Link href={href(`/u/${user}`)} className={pill}>
            {nav.profileCta}
          </Link>
          <button type="button" onClick={onReplay} className={pill}>
            {nav.replay}
          </button>
        </div>
        <div className="flex justify-between pt-1 text-[11px] font-medium opacity-60">
          <a href={data.user.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline underline-offset-4">
            <span>{nav.lastfmCredit}</span>
            <ArrowUpRightIcon className="size-3" />
          </a>
          <Link href={href("/beatback")} className="underline underline-offset-4">
            {nav.otherUser}
          </Link>
        </div>
      </div>
    </div>
  );
}
