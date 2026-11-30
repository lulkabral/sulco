"use client";

import { Fragment, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { PlayIcon } from "@/components/Icons";
import { useBeatbackI18n } from "@/i18n/beatback/client";
import { INTL_LOCALE } from "@/i18n/config";
import { countryName } from "@/lib/beatback/countries";
import { COUNTRY_CENTER, FLAG_SVG, mapX, mapY, routePath, STAMP_SLOTS, WORLD_DOTS } from "@/lib/beatback/passport-map";
import { formatHeight, pilhaData, pilhaScale } from "@/lib/beatback/pilha";
import { pressRng } from "@/lib/beatback/vinyl-splatter";
import type { StoryData } from "@/lib/beatback/story-data";
import { BB } from "@/lib/beatback/story-themes";
import { giantFit } from "@/lib/beatback/title";
import { CountUp } from "../CountUp";
import { usePlayerApi } from "../player/BeatbackPlayer";
import { openingTrack } from "@/lib/beatback/soundtrack";
import {
  Arm,
  Corner,
  CornerGrooves,
  CornerLabel,
  CornerMatrix,
  Disc,
  DiscText,
  GfLayer,
  Halo,
  ListFooter,
  ListHeader,
  Photo,
  SceneBg,
  type AuraSpot,
  SealLabel,
  Sleeve,
  SpinGroup,
  Title,
  SharpSvgImage,
} from "../pieces";
import "./scenes.css";

const { cobalto, rosa, ambar, tomate, turquesa, lilas, creme, preto } = BB;

export type SceneProps = { beat: number; d: StoryData };

/** Texto do dicionário com **negrito** vira <b>. */
export function rich(text: string): ReactNode {
  return text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : <Fragment key={i}>{part}</Fragment>));
}

/** Classe `f` (sobe e aparece) ligada no tempo `k`, com atraso opcional. */
export const f = (beat: number, k: number, base = "f", x?: number) =>
  `${base}${beat >= k ? " on" : ""}${x != null && beat >= x ? " gone" : ""}`;
export const delay = (ms: number): CSSProperties => ({ transitionDelay: `${ms}ms` });

export function useFormat() {
  const { lang } = useBeatbackI18n();
  const intl = INTL_LOCALE[lang];
  const nf = new Intl.NumberFormat(intl);
  return { intl, n: (v: number) => nf.format(v) };
}

/** Número que conta até o valor quando o tempo dele chega (antes disso, 0). */
export function Count({ value, on }: { value: number; on: boolean }) {
  const { n } = useFormat();
  return on ? <CountUp value={value} format={n} durationMs={1700} /> : <span>0</span>;
}

/** Iniciais para capa ou foto sem imagem. */
export const initials = (s: string) =>
  s
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

// ---------------------------------------------------------------------------------------------
// 1 · agulha (abertura)
// ---------------------------------------------------------------------------------------------

export function AgulhaScene({ beat, d, trackCount }: SceneProps & { trackCount: number }) {
  const { b } = useBeatbackI18n();
  const t = b.story.agulha;
  const api = usePlayerApi();
  const [playing, setPlaying] = useState(false);
  const started = useRef(false);
  const on = beat >= 0;

  // "Tocar meu ano": a capa sai voando, o disco vai para o centro e gira; 2,6 s depois, a próxima cena.
  const play = useRef<() => boolean>(() => false);
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    play.current = () => {
      if (started.current) return true;
      started.current = true;
      // O som destrava aqui, ainda dentro do toque (o iOS exige).
      api.startAudio();
      setPlaying(true);
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      timers.push(
        setTimeout(() => {
          api.setSpin(1);
          const first = openingTrack(d.soundtrack);
          api.setNowPlaying(first ? `${first.title} · ${first.artist}` : null);
        }, reduce ? 0 : 900),
      );
      timers.push(setTimeout(() => api.go(1), reduce ? 300 : 2600));
      return true;
    };
    api.setTapHandler(() => play.current());
    return () => {
      timers.forEach(clearTimeout);
      api.setTapHandler(null);
    };
  }, [api, d.soundtrack]);

  return (
    <>
      <SceneBg kind="brilho" on={on} />
      <div className={`opener${on ? " on" : ""}${playing ? " play" : ""}`}>
        <div className="op-disc">
          <Halo kind="pontos" size={118} on={on} k={0.2} c1={ambar} c2="rgba(255,246,232,.55)" radii={[89, 97]} />
          <Disc vinyl={rosa} label={ambar} target="label">
            <DiscText size={42} fill={preto} dy={13}>
              s
            </DiscText>
          </Disc>
        </div>
        <div className="op-sleeve">
          <div className="op-arcs">
            <svg viewBox="-100 -100 200 200" aria-hidden="true">
              <CornerGrooves c={tomate} s={ambar} lab={preto} hole={ambar} lr={30} w={5.5} st={11} gap={9} />
            </svg>
          </div>
          <p className="op-k">{t.sleeveKicker}</p>
          <p className="op-logo">
            beatback<i>.</i>
          </p>
          <p className="op-sub">{t.sleeveSub(trackCount)}</p>
        </div>
        <div className="op-stk">
          <span>{t.stickerTop}</span>
          <b>{t.stickerNumber(d.pressing)}</b>
          <span>{t.stickerBottom}</span>
        </div>
      </div>
      <div className="abs" style={{ bottom: "9cqh" }}>
        <Title on={on} large>
          {t.hello(d.username)}
        </Title>
        <Title on={on} delay={140} large>
          {t.line2}
        </Title>
        <Title on={on} delay={280} large>
          {t.line3}
        </Title>
        <button type="button" className={f(beat, 0, "cta f")} style={delay(800)} onClick={() => play.current()}>
          <PlayIcon />
          {t.play}
        </button>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// 2 · primeira
// ---------------------------------------------------------------------------------------------

export function PrimeiraScene({ beat, d }: SceneProps) {
  const { b } = useBeatbackI18n();
  const { intl, n } = useFormat();
  const t = b.story.primeira;
  const fp = d.firstPlay;
  if (!fp) return null;
  const at = new Date(fp.at * 1000);
  const month = at.toLocaleDateString(intl, { month: "long" });
  const when = t.when(at.getDate(), month, at.getHours(), String(at.getMinutes()).padStart(2, "0"));
  const dd = `${String(at.getDate()).padStart(2, "0")}·${String(at.getMonth() + 1).padStart(2, "0")}`;
  const replays = at.getHours() < 6 ? t.replaysNight(n(fp.replays)) : t.replaysDay(n(fp.replays));
  return (
    <>
      <div className="abs" style={{ top: "16cqh" }}>
        <p className={f(beat, 0, "mono f")}>{when}</p>
        <Title on={beat >= 0} delay={100}>
          {t.line1}
        </Title>
        <Title on={beat >= 0} delay={240}>
          {t.line2}
        </Title>
      </div>
      <Sleeve
        on={beat >= 1}
        style={{ top: "38cqh", left: "7cqw", width: "48cqw" }}
        cover={{
          image: fp.track.image,
          bg: "#7a1f2b",
          accent: ambar,
          mark: initials(fp.track.title),
          ink: creme,
          fallback: { type: "track", artist: fp.track.artist, name: fp.track.title },
        }}
        disc={
          <>
            <Halo kind="pontos" size={150} on={beat >= 1} k={0.12} c1={ambar} c2={turquesa} />
            <Disc vinyl={rosa} label={ambar} target="disc">
              <DiscText size={17} fill={preto} dy={6}>
                {dd}
              </DiscText>
            </Disc>
          </>
        }
      />
      <div className="abs" style={{ bottom: "8cqh" }}>
        <p className={f(beat, 1, "t3 f")} style={delay(500)}>
          {fp.track.title}
        </p>
        <p className={f(beat, 1, "small f")} style={delay(600)}>
          {t.playingNow(fp.track.artist)}
        </p>
        {fp.replays > 0 && <p className={f(beat, 2, "body f")}>{rich(replays)}</p>}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// 3 · total
// ---------------------------------------------------------------------------------------------

/** Estroboscópio em volta do disco que sobe (duas fileiras de pontos). */
const TOTAL_STROBE = ([
  [94.5, 64, 1.3, preto],
  [98.5, 72, 1.3, tomate],
] as const).flatMap(([r, count, w, c]) =>
  Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    return { x: (r * Math.cos(a)).toFixed(2), y: (r * Math.sin(a)).toFixed(2), r: w, c };
  }),
);

export function TotalScene({ beat, d }: SceneProps) {
  const { b } = useBeatbackI18n();
  const { n } = useFormat();
  const t = b.story.total;
  const days = Math.max(1, Math.round(d.total.minutes / 1440));
  return (
    <>
      <SceneBg kind="disco" on={beat >= 0} />
      <GfLayer on={beat >= 0} viewBox="-100 -100 200 200" style={{ inset: "auto", left: "-15cqw", bottom: "-77cqw", width: "130cqw", height: "130cqw" }}>
        <SpinGroup k={0.12}>
          {TOTAL_STROBE.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={p.r} fill={p.c} />
          ))}
        </SpinGroup>
      </GfLayer>
      <div className="abs" style={{ top: "16cqh" }}>
        <Title on={beat >= 0}>{t.line1}</Title>
        <Title on={beat >= 0} delay={140}>
          {t.line2}
        </Title>
        <div className={f(beat, 1, "giant f")} style={{ fontSize: `${giantFit(n(d.total.plays), 31)}cqw` }}>
          <Count value={d.total.plays} on={beat >= 1} />
        </div>
        <p className={f(beat, 1, "t3 f")} style={delay(300)}>
          {t.unit}
        </p>
        <p className={f(beat, 2, "body f")}>{rich(t.body(n(d.total.minutes), n(days)))}</p>
      </div>
      <div className={f(beat, 0, "rise f")}>
        <Disc vinyl={cobalto} label={preto} target="disc">
          <DiscText size={17} fill={ambar} dy={6}>
            2026
          </DiscText>
        </Disc>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// 4 · pilha
// ---------------------------------------------------------------------------------------------

/** Silhuetas dos objetos de comparação (caixa w × h do objeto), em tomate com furos creme. */
const VIO =
  "M19 0h4v3h-1v30h1.5c2 0 3 1 3 3v2c0 1.5 1 2.5 2.6 3.6 4.8 3.2 6.9 7.6 6.9 12.4 0 3.4-1.4 6.2-3.6 8.3 3.4 2.9 5.6 7.2 5.6 12.3C38 88.4 30.2 100 19.5 100 8.8 100 1 88.4 1 75.5c0-5.1 2.2-9.4 5.6-12.3C4.4 61.1 3 58.3 3 54.9c0-4.8 2.1-9.2 6.9-12.4C11.5 41.4 12.5 40.4 12.5 38.9v-2c0-2 1-3 3-3H17V3h-1V0z";
const SHAPES: Record<string, string> = {
  speaker: `<rect x="0" y="0" width="20" height="30" rx="2.5"/><circle cx="10" cy="19" r="6.5" fill="${creme}"/><circle cx="10" cy="19" r="2.4"/><circle cx="10" cy="6.5" r="3" fill="${creme}"/>`,
  ukulele: `<g transform="scale(.55) translate(.5 0)"><path d="${VIO}"/><circle cx="19.5" cy="72" r="6" fill="${creme}"/></g>`,
  guitar: `<path d="${VIO}"/><circle cx="19.5" cy="72" r="6" fill="${creme}"/><rect x="13" y="85" width="13" height="2" fill="${creme}"/>`,
  person: `<circle cx="23" cy="12" r="11"/><path d="M23 26c-11 0-19 6-19 17v40c0 3 2 5 5 5h3v76c0 3 2 6 5 6h12c3 0 5-3 5-6V88h3c3 0 5-2 5-5V43c0-11-8-17-19-17z"/>`,
  door: `<path d="M0 0h92v210H0z M10 10v200h72V10z"/><rect x="18" y="20" width="56" height="70" rx="2"/><rect x="18" y="104" width="56" height="96" rx="2"/><circle cx="70" cy="108" r="4"/>`,
  floor: `<path d="M0 0h160v300H0z M20 40v80h50V40z M90 40v80h50V40z M60 170v130h40V170z"/>`,
  giraffe: `<path d="M168 0c10 0 16 6 16 14 0 5-3 9-8 11l-6 6-24 196c24 4 44 16 52 34 6 13 7 28 4 44l-4 245h-20l-4-200-30 10-6 190h-20l-2-190c-30-4-56-14-74-30l-8 220H14l-4-260c-4-20 4-40 26-52 30-16 62-14 84-12l20-190-10-6c-6-4-8-10-6-16 4-10 14-14 26-14h18z"/>`,
  building: `<path d="M0 0h420v1000H0z"/>${[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => `<rect x="${40 + c * 95}" y="${80 + r * 320}" width="60" height="160" fill="${creme}"/>`).join("")).join("")}`,
};
const STACK_COLORS = ["#2a6fb0", "#e8c23a", "#d83a2a", preto, turquesa, rosa, cobalto, tomate, "#e9e2d0", "#5b2a86"];

export function PilhaScene({ beat, d }: SceneProps) {
  const { b } = useBeatbackI18n();
  const { intl } = useFormat();
  const t = b.story.pilha;
  const p = pilhaData(d.total.minutes);
  const phrase = t[p.kind](t.objects[p.obj.id]);
  const s = pilhaScale(p, phrase);
  const alt = formatHeight(p.cm, intl);
  const cols = d.coverColors.length >= 3 ? d.coverColors : STACK_COLORS;
  const rr = pressRng(p.lps);
  const slices = Array.from({ length: s.slices }, (_, i) => {
    const y = (s.slices - 1 - i) * 10;
    const off = (rr() - 0.5) * 7;
    const w = 93 + rr() * 6;
    const c = cols[Math.floor(rr() * cols.length)];
    return { y, x: (3 + off).toFixed(1), w: w.toFixed(1), c, delay: Math.floor((i * 1500) / s.slices) };
  });
  const tick = (v: number) => (v >= 100 && s.step >= 50 ? `${(v / 100).toLocaleString(intl)} m` : String(v));
  const objLabel = p.obj.h >= 100 ? `${(p.obj.h / 100).toLocaleString(intl)} m` : `${p.obj.h} cm`;
  const on1 = beat >= 1;
  return (
    <>
      <SceneBg kind="disco" on={beat >= 0} />
      <div className="abs" style={{ top: "15cqh" }}>
        <p className={f(beat, 0, "mono f")}>{t.kicker}</p>
        <Title on={beat >= 0} delay={100}>
          {t.line1}
        </Title>
        <Title on={beat >= 0} delay={240}>
          {t.line2}
        </Title>
      </div>
      <div className="abs" style={{ top: "32cqh" }}>
        <p className={f(beat, 1, "giant f")} style={{ fontSize: `${giantFit(alt, 20)}cqw`, margin: 0 }}>
          {p.cm < 100 ? (
            <>
              <Count value={p.cm} on={on1} /> cm
            </>
          ) : (
            alt
          )}
        </p>
        <p className={f(beat, 1, "t3 f")} style={{ ...delay(300), marginTop: ".6cqh" }}>
          {t.lpsBefore} <Count value={p.lps} on={on1} /> {t.lpsAfter}
        </p>
      </div>
      <div className={`pilha${on1 ? " on" : ""}`} style={{ bottom: `${s.two ? 23 : 18}cqh` }}>
        <div className="rul" style={{ height: `${s.area}cqh` }}>
          <s />
          {s.ticks.map((v) => (
            <Fragment key={v}>
              <i style={{ bottom: `${v * s.k}cqh`, width: `${v % (s.step * 2) ? 2 : 3.6}cqw` }} />
              <b style={{ bottom: `calc(${v * s.k}cqh - 1.1cqw)` }}>{tick(v)}</b>
            </Fragment>
          ))}
        </div>
        <svg
          className={`stk${on1 ? " on" : ""}`}
          style={{ height: `${s.stackH}cqh` }}
          viewBox={`0 0 100 ${s.slices * 10}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {slices.map((sl, i) => (
            <g key={i} className="sl" style={delay(sl.delay)}>
              <rect x={sl.x} y={sl.y + 0.8} width={sl.w} height="8.4" rx="1" fill={sl.c} />
              <rect x={sl.x} y={sl.y + 0.8} width="5" height="8.4" fill="rgba(0,0,0,.22)" />
            </g>
          ))}
        </svg>
        <div className={`hmark${on1 ? " on" : ""}`} style={{ bottom: `${s.stackH}cqh` }}>
          <span>{alt}</span>
        </div>
        <div
          className={`obj${beat >= 2 ? " on" : ""}`}
          style={{ height: `${p.obj.h * s.k}cqh`, width: `${p.obj.w * s.k}cqh` }}
        >
          <em>{objLabel}</em>
          <svg
            viewBox={`0 0 ${p.obj.w} ${p.obj.h}`}
            preserveAspectRatio="xMidYMax meet"
            fill={tomate}
            aria-hidden="true"
            dangerouslySetInnerHTML={{ __html: SHAPES[p.obj.id] }}
          />
        </div>
      </div>
      <div className="abs" style={{ bottom: "7cqh" }}>
        <p className={f(beat, 2, "t2 f")} style={{ fontSize: "7cqw" }}>
          {phrase.slice(0, -1)}
          <span className="acc">.</span>
        </p>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// 5 · loop
// ---------------------------------------------------------------------------------------------

export function LoopScene({ beat, d }: SceneProps) {
  const { b } = useBeatbackI18n();
  const { intl, n } = useFormat();
  const t = b.story.loop;
  const clip = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const lp = d.loop;
  if (!lp) return null;
  const day = new Date(lp.day * 1000).toLocaleDateString(intl, { day: "numeric", month: "long" });
  const hasCover = Boolean(lp.track.image);
  return (
    <>
      <SceneBg kind="disco" on={beat >= 0} />
      <div className="abs" style={{ top: "16cqh" }}>
        <Title on={beat >= 0}>{t.line1}</Title>
        <Title on={beat >= 0} delay={140}>
          {t.line2}
        </Title>
        <Title on={beat >= 0} delay={280}>
          {t.line3}
        </Title>
      </div>
      <div className="tt" style={{ top: "36cqh", width: "54cqw", left: "57%" }}>
        <div>
          <Halo kind="pontos" size={128} on={beat >= 0} k={0.3} c1={ambar} c2={creme} radii={[83, 93]} />
          <Disc vinyl={turquesa} label={ambar} labelR={hasCover ? 42 : 34} target="label">
            {hasCover && lp.track.image ? (
              <>
                <defs>
                  <clipPath id={`lp${clip}`}>
                    <circle r="41" />
                  </clipPath>
                </defs>
                <SharpSvgImage
                  href={lp.track.image}
                  x="-41"
                  y="-41"
                  width="82"
                  height="82"
                  preserveAspectRatio="xMidYMid slice"
                  clipPath={`url(#lp${clip})`}
                />
                <circle r="41.5" fill="none" stroke={ambar} strokeWidth="2.4" />
              </>
            ) : (
              <DiscText size={26} fill={preto} dy={9}>
                {initials(lp.track.artist)}
              </DiscText>
            )}
            <path d="M-20 -70 A73 73 0 0 1 52 -52" stroke={creme} strokeWidth="1.6" fill="none" strokeLinecap="round" opacity=".85" />
          </Disc>
        </div>
        <Arm down className={`skip${beat >= 1 ? " on" : ""}`} />
      </div>
      <div className="abs" style={{ bottom: "8cqh" }}>
        <p className={f(beat, 1, "mono f")}>{day}</p>
        <p className={f(beat, 1, "giant f")} style={{ fontSize: `${giantFit(`${n(lp.times)}×`, 24)}cqw`, margin: 0 }}>
          <Count value={lp.times} on={beat >= 1} />×
        </p>
        <p className={f(beat, 2, "body f")}>{rich(t.body(lp.track.title, n(lp.times)))}</p>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// 6 · passaporte
// ---------------------------------------------------------------------------------------------

/** Tinta de cada carimbo (e do pino), na ordem da página: a casa em preto. */
const STAMP_INK = [preto, tomate, cobalto, rosa, cobalto, tomate];

export function PassaporteScene({ beat, d }: SceneProps) {
  const { b } = useBeatbackI18n();
  const { intl } = useFormat();
  const t = b.story.passaporte;
  const pp = d.passport;
  if (!pp) return null;
  const home = COUNTRY_CENTER[pp.home];
  const [hx, hy] = [mapX(home[0]), mapY(home[1])];
  const rest = pp.countries.filter((c) => c.code !== pp.home);
  const name = (code: (typeof pp.countries)[number]["code"]) => countryName(code, intl);
  return (
    <>
      <div className="abs" style={{ top: "15cqh" }}>
        <Title on={beat >= 0}>{t.line1}</Title>
        <Title on={beat >= 0} delay={140}>
          <>
            {t.line2Before} <Count value={pp.total} on={beat >= 0} /> {t.line2After.slice(0, -1)}
            <span className="acc">.</span>
          </>
        </Title>
      </div>
      <div className={`wmap${beat >= 1 ? " on" : ""}`}>
        <svg className="world" viewBox="0 6 360 150" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
          <g fill="rgba(13,13,18,.22)">
            {WORLD_DOTS.map(([x, y]) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r="1.25" />
            ))}
          </g>
          {rest.map((c, i) => (
            <path
              key={c.code}
              className="rt"
              style={delay(300 + i * 220)}
              d={routePath(home, COUNTRY_CENTER[c.code])}
              fill="none"
              stroke={preto}
              strokeWidth="1.4"
              strokeDasharray="3.5 3"
              strokeLinecap="round"
            />
          ))}
          {[{ code: pp.home }, ...rest].map((c, i) => {
            const [lon, lat] = COUNTRY_CENTER[c.code];
            const x = mapX(lon);
            const y = mapY(lat);
            return (
              <g key={c.code} className="pin" style={{ ...delay(i ? 520 + (i - 1) * 220 : 100), transformOrigin: `${x}px ${y}px` }}>
                <circle cx={x} cy={y} r={i ? 4.2 : 6} fill={STAMP_INK[i] ?? preto} stroke={creme} strokeWidth="1.6" />
              </g>
            );
          })}
          <text x={hx + 9} y={hy + 4} fontFamily="var(--bb-mono)" fontSize="9" letterSpacing="1" fill={preto}>
            {t.you}
          </text>
        </svg>
      </div>
      <p className={f(beat, 1, "abs body f")} style={{ top: "56.5cqh", margin: 0, ...delay(1300) }}>
        {rich(
          pp.homePct > 0
            ? t.body(String(pp.homePct), pp.surprise ? name(pp.surprise) : name(pp.home))
            : t.bodyGlobal(
                name(pp.countries[0].code),
                String(pp.countries[0].pct),
                pp.surprise ? name(pp.surprise) : name(pp.countries[0].code),
              ),
        )}
      </p>
      <div className={`ppage${beat >= 2 ? " on" : ""}`}>
        <p className="pph">
          <span>{t.pageTitle}</span>
          <span>{t.pageNumber(d.pressing)}</span>
        </p>
        <div className="ppst" style={{ "--sbg": creme } as CSSProperties}>
          {pp.countries.slice(0, 6).map((c, i) => {
            const [w, h, x, y, r, rect] = STAMP_SLOTS[i];
            const flag = FLAG_SVG[c.code];
            const data = c.code === pp.surprise ? `${c.pct}% · ${c.topArtist}` : `${c.pct}%`;
            return (
              <div
                key={c.code}
                className={`stamp${rect ? "" : " round"}${beat >= 3 ? " on" : ""}`}
                style={
                  {
                    "--c": STAMP_INK[i],
                    "--r": `${r}deg`,
                    left: `${x}cqw`,
                    top: `${y}cqh`,
                    width: `${w}cqw`,
                    height: `${h}cqw`,
                    transitionDelay: `${i * 230}ms`,
                  } as CSSProperties
                }
              >
                {flag && (
                  <i className="flag">
                    <svg viewBox="0 0 30 20" preserveAspectRatio="xMidYMid meet" aria-hidden="true" dangerouslySetInnerHTML={{ __html: flag }} />
                  </i>
                )}
                <b>{name(c.code)}</b>
                <span>{data}</span>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// 7 · gêneros
// ---------------------------------------------------------------------------------------------

/** Divisórias da estante: fundo e tinta, do nº 1 ao nº 5. */
const DIVIDERS = [
  [creme, preto],
  [ambar, preto],
  [turquesa, preto],
  [rosa, preto],
  [cobalto, creme],
] as const;

export function GenerosScene({ beat, d }: SceneProps) {
  const { b } = useBeatbackI18n();
  const t = b.story.generos;
  const top = d.genres[0]?.name ?? "";
  const reps = Math.max(4, Math.ceil(28 / Math.max(2, top.length + 3)));
  const half = `${top} · `.repeat(reps);
  return (
    <>
      <div className={f(beat, 0, "rows f", 1)} aria-hidden="true">
        {Array.from({ length: 9 }, (_, i) => (
          <div key={i} className="row">
            <span>{half}</span>
            <span>{half}</span>
          </div>
        ))}
      </div>
      <div className={`abs${beat >= 2 ? " gone" : ""}`} style={{ top: "30cqh" }}>
        <Title on={beat >= 1}>{t.line1}</Title>
        <Title on={beat >= 1} delay={140}>
          {t.line2}
        </Title>
        <div style={{ height: "2.4cqh" }} />
        <Title on={beat >= 1} delay={500}>
          {t.line3}
        </Title>
        <Title on={beat >= 1} delay={640}>
          {t.line4}
        </Title>
        <Title on={beat >= 1} delay={780}>
          {t.line5}
        </Title>
      </div>
      <ListHeader
        on={beat >= 2}
        kicker={b.pieces.listKicker(d.pressing)}
        line1={t.listLine1}
        line2={
          <>
            {t.listLine2Before} <em>2026</em>
            <span className="acc">.</span>
          </>
        }
      />
      <div className={`gdivs${beat >= 2 ? " on" : ""}`}>
        {d.genres.slice(0, 5).map((g, i) => (
          <div
            key={g.name}
            className="gdv"
            style={{ top: `${34.5 + i * 10.4}cqh`, background: DIVIDERS[i][0], color: DIVIDERS[i][1], ...delay(300 + i * 140) }}
          >
            <span className="tab">
              {t.tab(i + 1)} <i>·</i> {g.pct}%
            </span>
            <div className="in">
              <b style={{ fontSize: `${Math.min(9, 5 + g.pct * 0.3, 72 / Math.max(1, [...g.name].length * 0.6)).toFixed(1)}cqw` }}>{g.name}</b>
            </div>
          </div>
        ))}
      </div>
      <ListFooter on={beat >= 2} site={b.pieces.site} credit={b.pieces.credit} delay={1200} />
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// 8 · cult (o selo)
// ---------------------------------------------------------------------------------------------

/** Nome e dado do selo da pessoa, já formatados ("cult", "4.312 ouvintes"). */
export function useSealText(d: StoryData) {
  const { b } = useBeatbackI18n();
  const { n } = useFormat();
  const name = b.seals.names[d.seal.id];
  const fmt = b.seals.data[d.seal.id] as (...a: string[]) => string;
  const data = fmt(...d.seal.args.map((a, i) => (i === 0 && /^\d+$/.test(a) ? n(Number(a)) : a)));
  return { name, data };
}

/** Aura do cult: lilás, cobalto e rosa nas bordas, longe do número e da frase. */
const CULT_AURA = [lilas, cobalto, rosa, lilas, cobalto];
const CULT_SPOTS: readonly AuraSpot[] = [
  [86, 8, 90, 0.5],
  [10, 18, 70, 0.35],
  [102, 58, 100, 0.4],
  [18, 102, 120, 0.45],
  [78, 98, 90, 0.4],
];

export function CultScene({ beat, d }: SceneProps) {
  const { b } = useBeatbackI18n();
  const { n } = useFormat();
  const { name: sealName, data: sealData } = useSealText(d);
  const t = b.story.cult;
  const c = d.cult;
  if (!c) return null;
  const matrix = t.matrix(d.pressing, sealName.toUpperCase(), sealData.toUpperCase()).repeat(2);
  return (
    <>
      <SceneBg kind="aura" on={beat >= 0} colors={CULT_AURA} spots={CULT_SPOTS} />
      <SceneBg kind="brilho" on={beat >= 0} />
      <Corner cx={76} cy={32.5} w={52} on={beat >= 3} k={0.18}>
        <CornerMatrix c={lilas} text={matrix} />
      </Corner>
      <div className={`abs${beat >= 1 ? " gone" : ""}`} style={{ top: "30cqh" }}>
        <Title on={beat >= 0}>{t.line1}</Title>
        <Title on={beat >= 0} delay={140}>
          {t.line2}
        </Title>
      </div>
      <div className={f(beat, 1)} style={{ position: "absolute", left: "7cqw", top: "16cqh" }}>
        <Photo className="big" image={c.image} mark={initials(c.artist)} bg="#5b2a86" ink={creme} />
      </div>
      <div className={f(beat, 3, "seal drop")} style={{ right: "7cqw", top: "23cqh", width: "34cqw" }}>
        <SealLabel seal={d.seal.id} data={sealData} target />
      </div>
      <div className="abs" style={{ top: "46cqh" }}>
        <p className={f(beat, 1, "giant f")} style={{ fontSize: `${giantFit(n(c.listeners), 22)}cqw`, margin: 0 }}>
          <Count value={c.listeners} on={beat >= 1} />
        </p>
        <p className={f(beat, 1, "t3 f")} style={delay(300)}>
          {t.listenersBefore} <span className="acc">{c.artist}</span>.
        </p>
        <div style={{ marginTop: "3cqh" }}>
          <Title on={beat >= 2} large>
            {t.oneOfThem}
          </Title>
        </div>
        <p className={f(beat, 3, "body f")}>{rich(t.seal(sealName))}</p>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// 9 · virar (intervalo)
// ---------------------------------------------------------------------------------------------

export function VirarScene({ beat }: SceneProps) {
  const { b } = useBeatbackI18n();
  const t = b.story.virar;
  return (
    <>
      <SceneBg kind="disco" on={beat >= 0} />
      <Corner cx={99} cy={33} w={46} on={beat >= 0} k={0.2}>
        <CornerLabel c={ambar} ink={preto} hole={preto} big="A" text={t.corner} />
      </Corner>
      <div className={`abs${beat >= 1 ? " gone" : ""}`} style={{ top: "17cqh" }}>
        <Title on={beat >= 0} large>
          {t.end}
        </Title>
      </div>
      <div className="abs" style={{ top: "17cqh" }}>
        <Title on={beat >= 1} delay={300} large>
          {t.flip}
        </Title>
      </div>
      <div className="flipwrap">
        <div className={`flip${beat >= 1 ? " on" : ""}`}>
          <div className="face">
            <Disc vinyl={rosa} label={ambar}>
              <DiscText size={46} fill={preto} dy={16}>
                A
              </DiscText>
            </Disc>
          </div>
          <div className="face back">
            <Disc vinyl={turquesa} label={ambar} target="label">
              <DiscText size={46} fill={preto} dy={16}>
                B
              </DiscText>
            </Disc>
          </div>
        </div>
      </div>
      <p className={f(beat, 0, "abs body f")} style={{ bottom: "9cqh" }}>
        {rich(t.body)}
      </p>
    </>
  );
}
