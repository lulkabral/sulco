"use client";

import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import { useBeatbackI18n } from "@/i18n/beatback/client";
import { cleanTitle, guessOptions, LINEUP_MAX, lineupFit, oneInEvery, topTitleFit } from "@/lib/beatback/side-b";
import { splitTitleAccent } from "@/lib/beatback/title";
import { BB, type SceneTheme } from "@/lib/beatback/story-themes";
import { pressRng, yearVinylRecipe } from "@/lib/beatback/vinyl-splatter";
import { usePlayerApi } from "../player/BeatbackPlayer";
import {
  Corner,
  CornerDots,
  CornerGrooves,
  CornerLabel,
  Cover,
  Disc,
  DiscText,
  DuotonePhoto,
  FitTitle,
  Halo,
  ListFooter,
  ListHeader,
  Photo,
  PressedVinyl,
  SceneBg,
  type AuraSpot,
  SealLabel,
  Sleeve,
  Title,
  type CoverArt,
  SharpSvgImage,
} from "../pieces";
import { delay, f, initials, rich, useFormat, useSealText, type SceneProps } from "./SideA";

const { cobalto, rosa, ambar, tomate, turquesa, lilas, creme, preto } = BB;

/** Cor do disco de cada artista do top 5 (e das fotos em duotone), na ordem. */
const ARTIST_DISC = [cobalto, rosa, turquesa, lilas, ambar];
/** Capas desenhadas quando falta a imagem: cores do protótipo. */
const FALLBACK_COVERS = ["#2a6fb0", "#e9e2d0", "#2b2b2b", "#3a3a2a", "#d83a2a", "#cfd6de"];

/** Capa de uma música ou álbum: a imagem ou a capa desenhada com as iniciais. */
function art(image: string | null | undefined, name: string, i: number, colors: string[], fallback?: CoverArt["fallback"]): CoverArt {
  const bg = colors[i % Math.max(1, colors.length)] ?? FALLBACK_COVERS[i % FALLBACK_COVERS.length];
  return { image, bg, accent: ambar, mark: initials(name), ink: creme, fallback };
}

/** Data curta no estilo do protótipo ("27 de maio"). */
const dayMonth = (sec: number, intl: string) => new Date(sec * 1000).toLocaleDateString(intl, { day: "numeric", month: "long" });

// ---------------------------------------------------------------------------------------------
// 10 · top (Minhas músicas de 2026)
// ---------------------------------------------------------------------------------------------

export function TopScene({ beat, d }: SceneProps) {
  const { b } = useBeatbackI18n();
  const { n } = useFormat();
  const t = b.story.top;
  const [first, ...rest] = d.tracks;
  if (!first) return null;
  const firstTitle = cleanTitle(first.title);
  const fit = topTitleFit(firstTitle);
  return (
    <>
      <Corner cx={112} cy={40} w={52} on={beat >= 0} k={0.25}>
        <CornerGrooves c={tomate} s={creme} lab={preto} lr={34} w={3.6} st={8.5} />
      </Corner>
      <ListHeader
        on={beat >= 0}
        kicker={b.pieces.listKicker(d.pressing)}
        line1={t.listLine1}
        line2={
          <>
            {t.listLine2Before} <em>2026</em>
            <span className="acc">.</span>
          </>
        }
      />
      <div className={`hero1${beat >= 5 ? " on" : ""}`}>
        <div className="hc">
          <Cover {...art(first.image, first.title, 0, d.coverColors, { type: "track", artist: first.artist, name: first.title })} share="k1" />
        </div>
        <div>
          <span className="rk big">1</span>
          <p className="nm" style={{ fontSize: `${fit.size}cqw`, WebkitLineClamp: fit.lines }} title={firstTitle}>
            {firstTitle}
          </p>
          <p className="ar" title={first.artist}>
            {first.artist}
          </p>
          <p className="pl">{t.plays(n(first.plays))}</p>
        </div>
      </div>
      <div className="abs" style={{ top: "57cqh" }}>
        {rest.slice(0, 4).map((tr, i) => {
          const rank = i + 2;
          return (
            <div key={rank} className={f(beat, 6 - rank, "srow f")}>
              <span className="rk">{rank}</span>
              <Cover {...art(tr.image, tr.title, rank - 1, d.coverColors, { type: "track", artist: tr.artist, name: tr.title })} />
              <div>
                <p className="nm">{cleanTitle(tr.title)}</p>
                <p className="ar">
                  {tr.artist} · {t.times(n(tr.plays))}
                </p>
              </div>
            </div>
          );
        })}
      </div>
      <ListFooter on={beat >= 5} site={b.pieces.site} credit={b.pieces.credit} delay={900} />
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// 11 · musica (a música do ano)
// ---------------------------------------------------------------------------------------------

export function MusicaScene({ beat, d, theme }: SceneProps & { theme: SceneTheme }) {
  const { b } = useBeatbackI18n();
  const { intl, n } = useFormat();
  const t = b.story.musica;
  const tr = d.tracks[0];
  if (!tr) return null;
  const dark = theme.flat ?? theme.ti;
  const title = cleanTitle(tr.title);
  const body = [t.body(n(tr.plays)), d.trackPeak ? t.peak(dayMonth(d.trackPeak.day, intl), n(d.trackPeak.plays)) : ""]
    .filter(Boolean)
    .join(" ");
  return (
    <>
      <div className="abs" style={{ top: "16cqh" }}>
        <p className={f(beat, 0, "mono f")}>{t.kicker}</p>
        <FitTitle on={beat >= 0} width={62}>
          {title}
        </FitTitle>
        <p className={f(beat, 0, "t3 f")} style={{ ...delay(300), marginTop: "1.2cqh" }}>
          {tr.artist}
        </p>
      </div>
      <div
        className={`stamp round${beat >= 2 ? " on" : ""}`}
        style={
          {
            "--c": ambar,
            "--sbg": dark,
            background: dark,
            "--r": "-10deg",
            right: "7cqw",
            top: "30cqh",
            width: "25cqw",
            height: "25cqw",
          } as CSSProperties
        }
      >
        <b>{t.stampTop}</b>
        <span>{t.stampBottom(n(tr.plays))}</span>
      </div>
      <Sleeve
        on={beat >= 1}
        host
        share="k1"
        style={{ top: "44cqh" }}
        cover={art(tr.image, tr.title, 0, d.coverColors, { type: "track", artist: tr.artist, name: tr.title })}
        disc={
          <>
            <Halo kind="ecos" size={150} on={beat >= 1} c1={`${dark}8C`} c2={tomate} />
            <Disc vinyl={theme.vin} label={ambar} target="label">
              <DiscText size={20} fill={preto} dy={7}>
                {t.stampTop}
              </DiscText>
            </Disc>
          </>
        }
      />
      <p className={f(beat, 2, "abs body f")} style={{ bottom: "8cqh" }}>
        {rich(body)}
      </p>
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// 12 · palpite
// ---------------------------------------------------------------------------------------------

export function PalpiteScene({ beat, d }: SceneProps) {
  const { b } = useBeatbackI18n();
  const t = b.story.palpite;
  const api = usePlayerApi();
  const [picked, setPicked] = useState<number | null>(null);
  const opts = useMemo(() => guessOptions(d.artists.map((a) => a.name), d.pressing) ?? [], [d.artists, d.pressing]);
  const winner = d.artists[0]?.name;
  const right = opts.indexOf(winner ?? "");

  const active = beat >= 0;
  const pickedRef = useRef<number | null>(null);
  const pick = useRef<(i: number) => void>(() => {});
  useEffect(() => {
    pick.current = (i: number) => {
      if (!active || pickedRef.current != null) return;
      pickedRef.current = i;
      setPicked(i);
      api.applyBeat(1);
    };
  }, [api, active]);
  // Tocar fora das opções antes de escolher: "Vamos descobrir." (só quando a cena está ativa na tela).
  useEffect(() => {
    if (!active) return;
    api.setTapHandler(() => {
      if (pickedRef.current != null) return false;
      pick.current(-1);
      return true;
    });
    return () => api.setTapHandler(null);
  }, [api, active]);

  const res = picked == null ? "" : picked === right ? t.right : picked < 0 ? t.none : t.wrong(opts[picked]);
  const [resBody, resMark] = splitTitleAccent(res);
  return (
    <>
      <Corner cx={100} cy={22} w={34} on={beat >= 0} k={0.2}>
        <CornerDots
          rows={[
            [90, 22, 6, preto],
            [70, 18, 6, cobalto],
            [50, 14, 6, preto],
          ]}
        />
      </Corner>
      <div className="abs" style={{ top: "16cqh" }}>
        <p className={f(beat, 0, "mono f")}>{t.kicker}</p>
        <Title on={beat >= 0}>{t.line1}</Title>
        <Title on={beat >= 0} delay={120}>
          {t.line2}
        </Title>
        <Title on={beat >= 0} delay={240}>
          {t.line3}
        </Title>
      </div>
      <div className={`abs opts${picked != null ? " done" : ""}`} style={{ top: "41cqh" }}>
        {opts.map((name, i) => {
          const idx = d.artists.findIndex((a) => a.name === name);
          const a = d.artists[idx];
          const bg = ARTIST_DISC[idx] ?? cobalto;
          return (
            <button
              key={name}
              type="button"
              className={`${f(beat, 0, "opt f")}${i === right ? " right" : ""}${i === picked ? " picked" : ""}`}
              style={delay(600 + i * 120)}
              onClick={() => pick.current(i)}
              aria-pressed={picked === i}
            >
              <Photo
                image={a?.image}
                mark={initials(name)}
                bg={bg}
                ink={bg === ambar || bg === turquesa || bg === lilas ? preto : creme}
                share={name === winner ? "art" : undefined}
              />
              <span className="nm">{name}</span>
              {picked != null && (i === picked || i === right) && (
                <svg className="mk" viewBox="0 0 20 20" aria-hidden="true">
                  {i === right ? <path d="M4 10.5l4 4 8-9" /> : <path d="M5 5l10 10M15 5L5 15" />}
                </svg>
              )}
            </button>
          );
        })}
      </div>
      <p className={f(beat, 1, "abs t2 f")} style={{ bottom: "6.5cqh", fontSize: "7.8cqw", lineHeight: 1.08 }} aria-live="polite">
        {resBody}
        {resMark && <span className="acc">{resMark}</span>}
      </p>
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// 13 · artista (o artista do ano)
// ---------------------------------------------------------------------------------------------

export function ArtistaScene({ beat, d, theme }: SceneProps & { theme: SceneTheme }) {
  const { b } = useBeatbackI18n();
  const { intl, n } = useFormat();
  const t = b.story.artista;
  const clip = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const a = d.artists[0];
  if (!a) return null;
  const light = d.colors.artist ?? ambar;
  const every = oneInEvery(a.plays, d.total.plays);
  const since = d.artistSince ? dayMonth(d.artistSince, intl) : null;
  const sinceShort = d.artistSince
    ? new Date(d.artistSince * 1000).toLocaleDateString(intl, { day: "2-digit", month: "short" }).replace(/\.$/, "")
    : null;
  return (
    <>
      <SceneBg kind="disco" on={beat >= 0} />
      <SceneBg kind="aura" on={beat >= 0} colors={[light, theme.vin]} spots={ARTIST_SPOTS} />
      <div className={`stagebg${beat >= 0 ? " on" : ""}`} style={{ "--fade": theme.flat ?? preto } as CSSProperties}>
        <DuotonePhoto image={a.image} dark={preto} light={light} accent={theme.vin} align="max" />
      </div>
      <div className={`hero${beat >= 0 ? " on" : ""}`} data-host="">
        <Disc vinyl={theme.vin} label={light} labelR={48} target="label">
          {a.image ? (
            <>
              <defs>
                <clipPath id={`l${clip}`}>
                  <circle r="48" />
                </clipPath>
              </defs>
              <SharpSvgImage href={a.image} x="-48" y="-48" width="96" height="96" preserveAspectRatio="xMidYMid slice" clipPath={`url(#l${clip})`} />
            </>
          ) : (
            <DiscText size={30} fill={preto} dy={10}>
              {initials(a.name)}
            </DiscText>
          )}
        </Disc>
        <span className="lblspot" data-share="art" />
      </div>
      <div className={f(beat, 0, "selo pop")} style={delay(1000)}>
        {t.badge}
      </div>
      <div className="abs" style={{ bottom: "7cqh" }}>
        <p className={f(beat, 0, "mono f")} style={delay(500)}>
          {t.kicker}
        </p>
        <FitTitle on={beat >= 0} delay={600}>
          {a.name}
        </FitTitle>
        <div className="stats2">
          <div className={beat >= 3 ? "gone" : ""}>
            {every && <p className={f(beat, 1, "body f")}>{rich(t.share(n(every), a.name))}</p>}
            <p className={f(beat, 2, "body f")} style={{ marginTop: "1cqh" }}>
              {rich([t.plays(n(a.plays)), since ? t.since(since) : ""].filter(Boolean).join(" "))}
            </p>
          </div>
          <div className={`ticket${beat >= 3 ? " on" : ""}`}>
            <div>
              <p className="mono">{t.ticketKicker}</p>
              <p className="t3" style={{ fontSize: "6.4cqw" }}>
                {a.name}
              </p>
              <p className="mono">{[t.ticketPlays(n(a.plays)), sinceShort ? t.ticketSince(sinceShort) : ""].filter(Boolean).join(" · ")}</p>
            </div>
            <div className="stub">
              <p className="mono">{t.row}</p>
              <p className="t2">{t.seat}</p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// 14 · escalação (Meus artistas de 2026, em line-up)
// ---------------------------------------------------------------------------------------------

export function EscalacaoScene({ beat, d }: SceneProps) {
  const { b } = useBeatbackI18n();
  const { intl, n } = useFormat();
  const t = b.story.escalacao;
  const [head, ...rows] = d.artists;
  if (!head) return null;
  const since = d.artistSince ? dayMonth(d.artistSince, intl) : null;
  return (
    <>
      <ListHeader
        on={beat >= 0}
        kicker={b.pieces.listKicker(d.pressing)}
        line1={t.listLine1}
        line2={
          <>
            {b.story.top.listLine2Before} <em>2026</em>
            <span className="acc">.</span>
          </>
        }
      />
      {/* Mesma linha dos outros tops (músicas): o nº 1 em destaque e a lista do 2 ao 5, com fotos redondas. */}
      <div className={`hero1 art${beat >= 5 ? " on" : ""}`}>
        <span className="afoto big">
          <DuotonePhoto image={head.image} dark={preto} light={ARTIST_DISC[0]} accent={ambar} align="max" />
        </span>
        <div>
          <span className="rk big">1</span>
          <p className="lu-tag">{t.headliner}</p>
          <p className="anm" style={{ fontSize: `${lineupFit(head.name, 46, 9.4)}cqw` }}>
            {head.name}
          </p>
          <p className="pl">{[t.plays(n(head.plays)), since ? t.since(since) : ""].filter(Boolean).join(" · ")}</p>
        </div>
      </div>
      <div className="abs" style={{ top: "57cqh" }}>
        {rows.slice(0, 4).map((a, i) => (
          <div key={a.name} className={f(beat, 4 - i, "srow art f")}>
            <span className="rk">{i + 2}</span>
            <span className="afoto">
              <DuotonePhoto image={a.image} dark={preto} light={ARTIST_DISC[i + 1]} accent={ARTIST_DISC[i + 1]} align="max" />
            </span>
            <div>
              <p className="anm" style={{ fontSize: `${lineupFit(a.name, 58, LINEUP_MAX[i])}cqw` }}>
                {a.name}
              </p>
              <p className="ar">{t.plays(n(a.plays))}</p>
            </div>
          </div>
        ))}
      </div>
      <ListFooter on={beat >= 5} site={b.pieces.site} credit={b.pieces.credit} delay={700} />
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// 15 · estante (Meus discos de 2026)
// ---------------------------------------------------------------------------------------------

export function EstanteScene({ beat, d }: SceneProps) {
  const { b } = useBeatbackI18n();
  const t = b.story.estante;
  const al = d.albums;
  if (al.length < 5) return null;
  const tag = (i: number, ms: number) => (
    <span className={`ptag${beat >= 2 ? " on" : ""}`} style={delay(ms)}>
      {t.tag(i + 1)}
    </span>
  );
  const genre = d.genres[0]?.name;
  return (
    <>
      <SceneBg kind="bloco" on={beat >= 0} color={ambar} style={{ left: "-8cqw", top: "60cqh", width: "16cqw", height: "12cqh" }} />
      {genre && (
        <Corner cx={101} cy={20} w={30} on={beat >= 0} k={0.2}>
          <CornerLabel c={creme} ink={tomate} hole={tomate} big={t.tag(1).replace(" ", "")} text={t.corner(genre)} />
        </Corner>
      )}
      <ListHeader
        on={beat >= 0}
        kicker={b.pieces.listKicker(d.pressing)}
        line1={t.listLine1}
        line2={
          <>
            {b.story.top.listLine2Before} <em>2026</em>
            <span className="acc">.</span>
          </>
        }
      />
      <div className="abs shelf" style={{ top: "35.5cqh", height: "40cqh" }}>
        <div className={f(beat, 1, "alb big f")} style={{ left: 0, top: 0, width: "41cqw" }}>
          <div className={`peek${beat >= 2 ? " on" : ""}`}>
            <Disc vinyl={rosa} label={ambar} target="label" />
          </div>
          <Cover {...art(al[0].image, al[0].name, 0, d.coverColors, { type: "album", artist: al[0].artist, name: al[0].name })} />
          {tag(0, 500)}
        </div>
        <div className={f(beat, 1, "alb big f")} style={{ left: "45cqw", top: 0, width: "41cqw", ...delay(120) }}>
          <Cover {...art(al[1].image, al[1].name, 1, d.coverColors, { type: "album", artist: al[1].artist, name: al[1].name })} />
          {tag(1, 620)}
        </div>
        {[2, 3, 4].map((i, k) => (
          <div key={i} className={f(beat, 1, "alb sm3 f")} style={{ left: `${k * 30}cqw`, top: "25cqh", width: "26cqw", ...delay(240 + k * 110) }}>
            <Cover {...art(al[i].image, al[i].name, i, d.coverColors, { type: "album", artist: al[i].artist, name: al[i].name })} />
            {tag(i, 740 + k * 110)}
          </div>
        ))}
      </div>
      <ol className="abs alist tight" style={{ top: "76cqh" }}>
        {al.slice(0, 5).map((a, i) => (
          <li key={`${a.artist}-${a.name}`} className={f(beat, 3)} style={delay(i * 90)}>
            <em>{i + 1}</em>
            <b>{cleanTitle(a.name)}</b>
            <span>{a.artist}</span>
          </li>
        ))}
      </ol>
      <ListFooter on={beat >= 3} site={b.pieces.site} credit={b.pieces.credit} delay={700} />
    </>
  );
}

// ---------------------------------------------------------------------------------------------
// 16 · cores (o vinil prensado com as cores das capas)
// ---------------------------------------------------------------------------------------------

const GROOVES = Array.from({ length: 14 }, (_, i) => 40 + i * 4.1);

/** As tintas: gotas que giram em volta e os respingos que cada uma deixa no disco em branco. */
function paintFor(cols: string[], seed: string) {
  const rr = pressRng(`tinta:${seed}`);
  const U = 200 / 58;
  return cols.slice(0, 8).map((c, i, all) => {
    const a = (i / all.length) * 360 + 20;
    const ri = 9 + rr() * 15;
    const ar = (a * Math.PI) / 180;
    const R = ri * U;
    const x = R * Math.cos(ar);
    const y = R * Math.sin(ar);
    const blob = { rx: 13 + rr() * 8, ry: 8 + rr() * 6 };
    const lines = Array.from({ length: 6 }, () => {
      const da = (rr() - 0.5) * 0.7;
      const r0 = R - 6 + rr() * 10;
      const r1 = Math.min(98, r0 + 12 + rr() * 34);
      return {
        x1: r0 * Math.cos(ar + da),
        y1: r0 * Math.sin(ar + da),
        x2: r1 * Math.cos(ar + da * 1.3),
        y2: r1 * Math.sin(ar + da * 1.3),
        w: 2 + rr() * 6,
      };
    });
    const dots = Array.from({ length: 7 }, () => {
      const da = (rr() - 0.5) * 1.1;
      const r = Math.min(96, R + (rr() - 0.3) * 40);
      return { cx: r * Math.cos(ar + da), cy: r * Math.sin(ar + da), r: 1 + rr() * 3.4 };
    });
    return { c, a, ri, x, y, blob, lines, dots, d: i * 170 };
  });
}

/** Aura das cores: as cores das capas em volta do vinil (o título fica no escuro). */
const CORES_SPOTS: readonly AuraSpot[] = [
  [12, 56, 95, 0.62],
  [88, 50, 95, 0.62],
  [50, 64, 130, 0.4],
  [92, 6, 70, 0.35],
  [10, 100, 105, 0.55],
  [86, 100, 95, 0.55],
];

/** Aura do artista: a cor da foto embaixo, onde ficam o nome, os números e o ingresso. */
const ARTIST_SPOTS: readonly AuraSpot[] = [
  [12, 88, 110, 0.35],
  [90, 96, 100, 0.35],
  [55, 112, 120, 0.3],
];

export function CoresScene({ beat, d }: SceneProps) {
  const { b } = useBeatbackI18n();
  const t = b.story.cores;
  const clip = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const seal = useSealText(d);
  const recipe = useMemo(() => yearVinylRecipe(d.coverColors, d.pressing), [d.coverColors, d.pressing]);
  const dropColors = useMemo(() => {
    const [c0, c1, c2] = recipe.colors;
    return [c0, c2 ?? c0, c1 ?? c0, c0, c1 ?? c0, c2 ?? c0];
  }, [recipe.colors]);
  const paint = useMemo(() => paintFor(dropColors, d.pressing), [dropColors, d.pressing]);
  const f1 = (v: number) => v.toFixed(1);
  return (
    <>
      <SceneBg kind="aura" on={beat >= 1} colors={dropColors} spots={CORES_SPOTS} />
      <SceneBg kind="brilho" on={beat >= 0} />
      <div className="abs" style={{ top: "16cqh" }}>
        <Title on={beat >= 0}>{t.line1}</Title>
        <Title on={beat >= 0} delay={120}>
          {t.line2}
        </Title>
        <Title on={beat >= 0} delay={240}>
          {t.line3}
        </Title>
      </div>
      <div className={`tt press paint${beat >= 1 ? " on" : ""}`} style={{ top: "43cqh", width: "58cqw" }}>
        <div className={`pflip${beat >= 2 ? " on" : ""}`}>
          <div className="pface">
            <div className="pw spin">
              <svg viewBox="-100 -100 200 200" aria-hidden="true">
                <circle r="99" fill={creme} />
                <g fill="none" stroke="rgba(20,17,14,.09)" strokeWidth=".7">
                  {GROOVES.map((r) => (
                    <circle key={r} r={r.toFixed(1)} />
                  ))}
                </g>
                <circle r="97" fill="none" stroke="rgba(20,17,14,.18)" strokeWidth="2" />
              </svg>
              <svg className={`splats${beat >= 2 ? " on" : ""}`} viewBox="-100 -100 200 200" aria-hidden="true">
                <defs>
                  <clipPath id={`p${clip}`}>
                    <circle r="98" />
                  </clipPath>
                </defs>
                <g clipPath={`url(#p${clip})`}>
                  {paint.map((p) => (
                    <g key={p.d} className="sp" style={{ "--d": `${p.d}ms`, transformOrigin: `${f1(p.x)}px ${f1(p.y)}px` } as CSSProperties}>
                      <ellipse cx={f1(p.x)} cy={f1(p.y)} rx={f1(p.blob.rx)} ry={f1(p.blob.ry)} transform={`rotate(${p.a.toFixed(0)} ${f1(p.x)} ${f1(p.y)})`} fill={p.c} />
                      {p.lines.map((l, k) => (
                        <line key={k} x1={f1(l.x1)} y1={f1(l.y1)} x2={f1(l.x2)} y2={f1(l.y2)} stroke={p.c} strokeWidth={f1(l.w)} strokeLinecap="round" />
                      ))}
                      {p.dots.map((o, k) => (
                        <circle key={k} cx={f1(o.cx)} cy={f1(o.cy)} r={f1(o.r)} fill={p.c} />
                      ))}
                    </g>
                  ))}
                </g>
              </svg>
              <SealLabel seal={d.seal.id} data={seal.data} className="vlabel" />
              <span className="vhole" />
              <div className={`dropsin${beat >= 1 ? " on" : ""}`}>
                <div className={`drops${beat >= 2 ? " on" : ""}`}>
                  {paint.map((p) => (
                    <i key={p.d} style={{ "--a": `${p.a}deg`, "--ri": `${p.ri.toFixed(1)}cqw`, "--d": `${p.d}ms`, background: p.c } as CSSProperties} />
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="pface pback">
            <PressedVinyl recipe={recipe} seal={d.seal.id} sealData={seal.data} target="label" />
          </div>
        </div>
      </div>
      <div className="abs" style={{ bottom: "7cqh" }}>
        <p className={f(beat, 2, "t3 f")} style={delay(3700)}>
          {t.pressed}
        </p>
        <p className={f(beat, 2, "small f")} style={delay(3900)}>
          {t.seal(d.pressing)}
        </p>
      </div>
    </>
  );
}
