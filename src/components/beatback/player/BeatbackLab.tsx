"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { BeatbackLoadError, loadBeatback, type BeatbackProgress } from "@/lib/beatback/loader";
import { pressingNumber } from "@/lib/beatback/player";
import { storyDataFrom, type StoryData } from "@/lib/beatback/story-data";
import { STORY_ROUTE, type StorySceneKey } from "@/lib/beatback/story-route";
import { loadImage } from "@/lib/canvas/image";
import { thumbUrl } from "@/lib/grid/layout";
import { rgbToHex } from "@/lib/recap/palettes";
import { sampleCoverRgb } from "@/lib/vinyl-color";
import { buildStoryScenes } from "../scenes/build";
import { BB, SCENE_THEMES } from "@/lib/beatback/story-themes";
import { YEAR_VINYL_RECIPE, type PressedVinylRecipe } from "@/lib/beatback/vinyl-splatter";
import {
  Arm,
  Corner,
  CornerDots,
  CornerGrooves,
  CornerLabel,
  CornerMatrix,
  Cover,
  Disc,
  DiscText,
  Halo,
  Photo,
  PressedVinyl,
  SceneBg,
  SealLabel,
  Sleeve,
  Title,
} from "../pieces";
import { beatClass, BeatbackPlayer, type PlayerScene } from "./BeatbackPlayer";

/**
 * Bancada de testes do player (só em desenvolvimento, /beatback/lab).
 * - Sem parâmetro: os dados de exemplo do protótipo, com todas as cenas.
 * - `?u=usuario`: os dados reais do Last.fm (o loader de sempre); cenas sem dado são puladas.
 * As cenas já portadas usam os componentes de verdade; as outras mostram as peças da etapa 3
 * perto de onde vão ficar, até as etapas 5 e 6.
 */

const { cobalto, rosa, ambar, tomate, turquesa, lilas, creme, preto } = BB;
const VINYL: PressedVinylRecipe = {
  ...YEAR_VINYL_RECIPE,
  colors: ["#2a6fb0", "#e8c23a", "#d83a2a", rosa, turquesa, preto],
  weights: [5, 4, 2, 2, 2, 1],
  seed: "lab",
};
const KRYPTONITE = { bg: "#cfd6de", accent: "#2b3f63", mark: "K", ink: preto };

const at = (top: string, left: string, width: string, children: ReactNode) => (
  <div style={{ position: "absolute", top, left, width, aspectRatio: "1" }}>{children}</div>
);

function pieces(id: string, beat: number): ReactNode {
  const on = (k: number) => beat >= k;
  switch (id) {
    case "agulha":
      return (
        <>
          <SceneBg kind="brilho" on={on(0)} />
          {at("50cqh", "22cqw", "56cqw", (
            <>
              <Halo kind="pontos" size={118} on={on(0)} c1={ambar} c2="rgba(255,246,232,.55)" radii={[89, 97]} />
              <Disc vinyl={rosa} label={ambar} target="label">
                <DiscText size={42} fill={preto} dy={13}>
                  s
                </DiscText>
              </Disc>
            </>
          ))}
        </>
      );
    case "primeira":
      return (
        <Sleeve
          on={on(0)}
          style={{ top: "50cqh" }}
          cover={{ bg: "#d83a2a", accent: ambar, mark: "MB", ink: creme }}
          disc={
            <>
              <Halo kind="pontos" size={150} on={on(1)} k={0.12} c1={ambar} c2={turquesa} />
              <Disc vinyl={turquesa} label={ambar} target="disc" />
            </>
          }
        />
      );
    case "total":
      return (
        <>
          <SceneBg kind="disco" on={on(0)} />
          <div className={beatClass(beat, 0, "f")} style={{ position: "absolute", width: "120cqw", left: "-10cqw", bottom: "-72cqw" }}>
            <Disc vinyl={cobalto} label={preto} target="disc" />
          </div>
        </>
      );
    case "pilha":
      return <SceneBg kind="disco" on={on(0)} />;
    case "loop":
      return (
        <>
          <SceneBg kind="disco" on={on(0)} />
          <div style={{ position: "absolute", left: "13cqw", top: "52cqh", width: "74cqw", aspectRatio: "1", color: creme }}>
            <div style={{ position: "relative", width: "100%", height: "100%" }}>
              <Halo kind="pontos" size={128} on={on(0)} k={0.3} c1={ambar} c2={creme} radii={[83, 93]} />
              <Disc vinyl={turquesa} label={preto} target="label" />
            </div>
            <Arm down={on(1)} />
          </div>
        </>
      );
    case "cult":
      return (
        <>
          <SceneBg kind="brilho" on={on(0)} />
          <Corner cx={76} cy={25.6} w={52} on={on(3)} k={0.18}>
            <CornerMatrix c={lilas} text="BB-2026-0417-A ▲ SELO CULT · 4.312 OUVINTES · PRENSAGEM Nº 0417 · BB-2026-0417-A ▲ SELO CULT ·" />
          </Corner>
          <SealLabel seal="cult" data="4.312 ouvintes" className="seal" style={{ left: "24cqw", top: "56cqh", width: "52cqw" }} target />
        </>
      );
    case "virar":
      return (
        <>
          <SceneBg kind="disco" on={on(0)} />
          <Corner cx={99} cy={33} w={46} on={on(0)} k={0.2}>
            <CornerLabel c={ambar} ink={preto} hole={preto} big="A" text="LADO A · 33⅓ RPM · BEATBACK 2026 · FIM DO LADO A ·" />
          </Corner>
          {at("56cqh", "22cqw", "56cqw", <Disc vinyl={rosa} label={ambar} target="label" />)}
        </>
      );
    case "top":
      return (
        <>
          <Corner cx={112} cy={40} w={52} on={on(0)} k={0.25}>
            <CornerGrooves c={tomate} s={creme} lab={preto} lr={34} w={3.6} st={8.5} />
          </Corner>
          <Cover {...KRYPTONITE} share="k1" style={{ position: "absolute", left: "7cqw", top: "56cqh", width: "34cqw", fontSize: "11cqw" }} />
        </>
      );
    case "musica":
      return (
        <Sleeve
          on={on(0)}
          host
          share="k1"
          style={{ top: "44cqh" }}
          cover={KRYPTONITE}
          disc={
            <>
              <Halo kind="ecos" size={150} on={on(1)} c1="rgba(43,63,99,.55)" c2={tomate} />
              <Disc vinyl={rosa} label={ambar} target="label">
                <DiscText size={20} fill={preto} dy={7}>
                  nº 1
                </DiscText>
              </Disc>
            </>
          }
        />
      );
    case "palpite":
      return (
        <>
          <Corner cx={100} cy={22} w={34} on={on(0)} k={0.2}>
            <CornerDots rows={[[90, 22, 6, preto], [70, 18, 6, cobalto], [50, 14, 6, preto]]} />
          </Corner>
          <Photo mark="GD" bg="#d9c94a" ink="#35310f" share="art" style={{ position: "absolute", left: "7cqw", top: "56cqh" }} />
        </>
      );
    case "artista":
      return (
        <div data-host="" style={{ position: "absolute", left: "19cqw", top: "40cqh", width: "62cqw", aspectRatio: "1" }}>
          <Disc vinyl={cobalto} label="#d9c94a" labelR={48} target="label">
            <DiscText size={30} fill="#35310f" dy={10}>
              GD
            </DiscText>
          </Disc>
          <span data-share="art" style={{ position: "absolute", left: "26%", top: "26%", width: "48%", aspectRatio: "1", borderRadius: "50%" }} />
        </div>
      );
    case "escalacao":
      return at("56cqh", "22cqw", "56cqw", <Disc vinyl={ambar} label={preto} target="label" />);
    case "estante":
      return (
        <>
          <SceneBg kind="bloco" on={on(0)} color={ambar} style={{ left: "-8cqw", top: "60cqh", width: "16cqw", height: "12cqh" }} />
          <Corner cx={101} cy={20} w={30} on={on(0)} k={0.2}>
            <CornerLabel c={creme} ink={tomate} hole={tomate} big="nº1" text="SEÇÃO ROCK · DISCOS · SEBO DO SULCO ·" />
          </Corner>
          {at("56cqh", "22cqw", "56cqw", <Disc vinyl={turquesa} label={ambar} target="label" />)}
        </>
      );
    case "cores":
      return (
        <>
          <SceneBg kind="brilho" on={on(0)} />
          {at("50cqh", "14cqw", "72cqw", <PressedVinyl recipe={VINYL} seal="cult" sealData="4.312 ouvintes" target="label" />)}
        </>
      );
    case "fim":
      return at("50cqh", "14cqw", "72cqw", <PressedVinyl recipe={VINYL} seal="onivoro" sealData="9 gêneros" target="hole" />);
    default:
      return at("56cqh", "22cqw", "56cqw", <Disc vinyl={SCENE_THEMES.cob.vin} label={ambar} target="label" />);
  }
}

/** Cena ainda não portada: as peças da etapa 3 e os tempos. */
function placeholder(id: StorySceneKey): PlayerScene["render"] {
  return function PlaceholderScene(beat: number) {
    const step = STORY_ROUTE.find((s) => s.id === id)!;
    return (
      <>
        {pieces(id, beat)}
        <div className="abs" style={{ top: "22cqh" }}>
          <p className={beatClass(beat, 0, "mono f")}>{step.theme}</p>
          <Title on={beat >= 0} large>{`${step.id}.`}</Title>
          {step.dur.map((d, k) => (
            <Title key={k} on={beat >= k} delay={120}>
              {`${k + 1}/${step.dur.length} · ${d == null ? "toque" : d}`}
            </Title>
          ))}
        </div>
      </>
    );
  };
}

/** Dados de exemplo do protótipo v20 (a pessoa fictícia que ouviu Green Day e Offspring). */
const EXAMPLE: StoryData = {
  username: "exemplo",
  pressing: "0417",
  firstPlay: {
    at: Date.parse("2026-01-01T00:14:00") / 1000,
    track: { title: "Mr. Brightside", artist: "The Killers" },
    replays: 31,
  },
  total: { plays: 2638, minutes: 8929 },
  loop: { day: Date.parse("2026-03-03T12:00:00") / 1000, track: { title: "Basket Case", artist: "Green Day" }, times: 23 },
  passport: {
    total: 14,
    countries: [
      { code: "BR", pct: 38, topArtist: "Ventre" },
      { code: "US", pct: 29, topArtist: "Green Day" },
      { code: "GB", pct: 17, topArtist: "Five" },
      { code: "KR", pct: 4, topArtist: "PSY" },
      { code: "AU", pct: 3, topArtist: "Jet" },
      { code: "JP", pct: 2, topArtist: "Boris" },
    ],
    home: "BR",
    homePct: 38,
    surprise: "KR",
  },
  genres: [
    { name: "rock", pct: 41 },
    { name: "punk rock", pct: 18 },
    { name: "alternative", pct: 14 },
    { name: "alt rock", pct: 9 },
    { name: "punk", pct: 7 },
  ],
  cult: { artist: "Ventre", listeners: 4312, image: null },
  seal: { id: "cult", args: ["4312"] },
  coverColors: ["#2a6fb0", "#e8c23a", "#d83a2a", "#d9c94a", "#cfd6de", rosa, turquesa, "#e9e2d0"],
  nowPlaying: [
    "Mr. Brightside · The Killers",
    "The Kids Aren't Alright · The Offspring",
    "Gangnam Style · PSY",
    "Pretty Fly · The Offspring",
    "Elefante · Ventre",
    "Keep on Movin' · Five",
  ],
  tracks: [
    { title: "Kryptonite", artist: "3 Doors Down", plays: 142 },
    { title: "The Kids Aren't Alright", artist: "The Offspring", plays: 118 },
    { title: "Gangnam Style", artist: "PSY", plays: 97 },
    { title: "Keep on Movin'", artist: "Five", plays: 81 },
    { title: "Basket Case", artist: "Green Day", plays: 74 },
  ],
  trackPeak: { day: Date.parse("2026-05-27T12:00:00") / 1000, plays: 9 },
  artists: [
    { name: "Green Day", plays: 269, image: null },
    { name: "The Offspring", plays: 198, image: null },
    { name: "Five", plays: 118, image: null },
    { name: "Jack Black", plays: 106, image: null },
    { name: "Roxette", plays: 79, image: null },
  ],
  artistSince: Date.parse("2026-01-08T12:00:00") / 1000,
  albums: [
    { name: "Americana", artist: "The Offspring", image: null },
    { name: "Nimrod", artist: "Green Day", image: null },
    { name: "Invincible", artist: "Five", image: null },
    { name: "Joyride", artist: "Roxette", image: null },
    { name: "Dookie", artist: "Green Day", image: null },
  ],
  colors: { track: "#cfd6de", artist: "#d9c94a" },
  hidden: { track: { title: "Feel Good Inc.", artist: "Gorillaz" } },
};

/** Cores das 9 capas mais ouvidas, como no estúdio do Beatback. */
async function coverColors(urls: string[]): Promise<string[]> {
  const imgs = await Promise.all(urls.slice(0, 9).map((u) => loadImage(thumbUrl(u), 8000)));
  return imgs.flatMap((img) => {
    const rgb = img ? sampleCoverRgb(img) : null;
    return rgb ? [rgbToHex(rgb)] : [];
  });
}

export function BeatbackLab() {
  const [user, setUser] = useState<string | null | undefined>(undefined);
  const [data, setData] = useState<StoryData | null>(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    const u = new URLSearchParams(window.location.search).get("u");
    if (!u) {
      queueMicrotask(() => setUser(null));
      return;
    }
    const ctrl = new AbortController();
    queueMicrotask(() => setUser(u));
    loadBeatback(u, (p: BeatbackProgress) => setStatus(`${p.step} ${p.pct}%`), ctrl.signal)
      .then(async (loaded) => {
        const colors = await coverColors(loaded.topAlbums.map((a) => a.imageUrl).filter((x): x is string => Boolean(x)));
        // Cor da capa da música do ano e da foto do artista do ano (fundo das duas cenas).
        const [track, artist] = await Promise.all(
          [
            loaded.topTracks[0]?.imageUrl ?? loaded.moments?.trackCover,
            (loaded.topArtists[0] && loaded.moments?.artistPhotos[loaded.topArtists[0].name]) ?? loaded.topArtists[0]?.imageUrl,
          ].map(async (url) => {
            if (!url) return null;
            const img = await loadImage(thumbUrl(url), 8000);
            const rgb = img ? sampleCoverRgb(img) : null;
            return rgb ? rgbToHex(rgb) : null;
          }),
        );
        if (!ctrl.signal.aborted)
          setData(storyDataFrom(loaded, { pressing: pressingNumber(u), coverColors: colors, colors: { track, artist } }));
      })
      .catch((err) => setStatus(err instanceof BeatbackLoadError ? err.code : String(err)));
    return () => ctrl.abort();
  }, []);

  // Até ler o endereço, nada: sem isso, a história de exemplo pisca antes dos dados reais.
  const story = user === undefined ? null : user ? data : EXAMPLE;
  const scenes = useMemo(() => (story ? buildStoryScenes(story, placeholder) : []), [story]);
  // Para inspecionar os dados no console da bancada.
  useEffect(() => {
    (window as typeof window & { __story?: StoryData | null }).__story = story;
  }, [story]);
  if (!story) return <p style={{ padding: 24, fontFamily: "monospace" }}>{status || "…"}</p>;
  return <BeatbackPlayer key={story.pressing} scenes={scenes} pressing={story.pressing} debugHook />;
}
