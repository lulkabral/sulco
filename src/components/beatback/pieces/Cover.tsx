"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { sharpImage } from "@/lib/beatback/sharp-image";

export type CoverFallback = {
  type: "track" | "album";
  artist: string;
  name: string;
};

export type CoverArt = {
  /** Imagem da capa (Last.fm ou Deezer). Sem ela, a capa desenhada com as cores e a marca. */
  image?: string | null;
  /** Cor de fundo e do círculo da capa desenhada (e o fundo enquanto a imagem carrega). */
  bg: string;
  accent?: string;
  /** Uma ou duas letras na capa desenhada. */
  mark?: string;
  /** Cor da marca. */
  ink?: string;
  /** Busca complementar na Deezer se a capa inicial vier ausente ou quebrar na CDN do Last.fm. */
  fallback?: CoverFallback;
};

type CoverProps = CoverArt & {
  /** Objeto que atravessa de uma cena para a outra (`data-share`). */
  share?: string;
  className?: string;
  style?: CSSProperties;
};

/** Converte uma capa ampliada/original do Last.fm para 300x300 (às vezes a CDN dá 404 em 600x600). */
function lastfm300(url: string): string | null {
  try {
    const u = new URL(url);
    const isLastfm = u.hostname === "lastfm-img.freetls.fastly.net" || u.hostname === "lastfm.freetls.fastly.net";
    if (!isLastfm || !u.pathname.startsWith("/i/u/")) return null;
    if (u.pathname.startsWith("/i/u/300x300/")) return null;
    const stripped = u.pathname.replace(/^\/i\/u\/(?:\d+x\d+|\d+s)\//, "/i/u/");
    u.pathname = stripped.replace(/^\/i\/u\//, "/i/u/300x300/");
    return u.toString();
  } catch {
    return null;
  }
}

type Recovery = {
  key: string;
  /** 0 = versão maior c/ CORS, 1 = tamanho de origem (ou 300x300 no Last.fm) c/ CORS, 2 = buscando Deezer, 3 = Deezer c/ CORS, 4 = sem CORS, 5 = desenhada. */
  stage: number;
  altSrc?: string | null;
};

const isGifUrl = (url: string | null | undefined): boolean => Boolean(url && /\.gif(?:$|\?)/i.test(url));

/** Capa de disco: a imagem real (com recuperação automática se a CDN falhar ou vier GIF animado) ou a capa desenhada. */
export function Cover({ image, bg, accent, mark, ink, fallback, share, className = "", style }: CoverProps) {
  const recKey = `${image ?? ""}|${fallback?.type ?? ""}|${fallback?.artist ?? ""}|${fallback?.name ?? ""}`;
  const preferStatic = isGifUrl(image) && Boolean(fallback);
  const initialStage = !image ? (fallback ? 2 : 5) : preferStatic ? 2 : 0;
  const [rec, setRec] = useState<Recovery | null>(null);
  const stage = rec?.key === recKey ? rec.stage : initialStage;
  const altSrc = rec?.key === recKey ? (rec.altSrc ?? null) : null;

  useEffect(() => {
    if (stage !== 2 || !fallback) return;
    const ac = new AbortController();
    const params = new URLSearchParams({
      artist: fallback.artist,
      [fallback.type === "track" ? "track" : "album"]: fallback.name,
      source: "deezer",
    });
    fetch(`/api/lastfm/${fallback.type}?${params}`, { signal: ac.signal })
      .then((res) => (res.ok ? (res.json() as Promise<{ imageUrl?: string | null }>) : null))
      .then((body) => {
        if (ac.signal.aborted) return;
        const found = body?.imageUrl ?? null;
        if (found && found !== image && !isGifUrl(found)) {
          setRec({ key: recKey, stage: 3, altSrc: found });
        } else {
          setRec({ key: recKey, stage: image ? 4 : 5, altSrc: null });
        }
      })
      .catch(() => {
        if (!ac.signal.aborted) setRec({ key: recKey, stage: image ? 4 : 5, altSrc: null });
      });
    return () => ac.abort();
  }, [stage, fallback, image, recKey]);

  let activeSrc: string | null = null;
  let useCors = true;
  if (stage === 0 && image) {
    activeSrc = sharpImage(image);
  } else if (stage === 1 && image) {
    activeSrc = lastfm300(image) ?? image;
  } else if (stage === 3 && altSrc) {
    activeSrc = sharpImage(altSrc);
  } else if (stage === 4) {
    activeSrc = altSrc ?? (image ? (lastfm300(image) ?? image) : null);
    useCors = false;
  }

  const onError = () => {
    if (stage === 0 && image) {
      // A versão maior falhou: tenta a menor (300x300 no Last.fm, o tamanho de origem na Deezer).
      const has300 = Boolean(lastfm300(image)) || sharpImage(image) !== image;
      setRec({ key: recKey, stage: has300 ? 1 : fallback ? 2 : 4 });
    } else if (stage === 1) {
      setRec({ key: recKey, stage: fallback ? 2 : 4 });
    } else if (stage === 3) {
      setRec({ key: recKey, stage: 4, altSrc });
    } else {
      setRec({ key: recKey, stage: 5, altSrc });
    }
  };

  return (
    <div
      className={`cover ${className}`.trim()}
      data-share={share}
      style={{ "--a": bg, "--b": accent ?? bg, color: ink, ...style } as CSSProperties}
    >
      {activeSrc ? (
        // eslint-disable-next-line @next/next/no-img-element -- capa externa desenhada no canvas também (CORS)
        <img
          key={`${activeSrc}:${useCors ? "c" : "n"}`}
          src={activeSrc}
          alt=""
          crossOrigin={useCors ? "anonymous" : undefined}
          draggable={false}
          onError={onError}
        />
      ) : (
        <>
          {accent && <i />}
          {mark && <span>{mark}</span>}
        </>
      )}
    </div>
  );
}

type SleeveProps = {
  on: boolean;
  cover: CoverArt;
  /** O disco que sai da capa (um `Disc`) e o que mais for junto dele (halo). */
  disc: ReactNode;
  share?: string;
  /** Recebe o objeto compartilhado da cena anterior (`data-host`). */
  host?: boolean;
  style?: CSSProperties;
  className?: string;
};

/** Capa + disco saindo dela (o disco desliza para a direita quando a peça liga). */
export function Sleeve({ on, cover, disc, share, host, style, className = "" }: SleeveProps) {
  return (
    <div className={`sleeve${on ? " on" : ""} ${className}`.trim()} data-host={host ? "" : undefined} style={style}>
      <div className="sl-disc">{disc}</div>
      <Cover {...cover} share={share} />
    </div>
  );
}

type PhotoProps = {
  image?: string | null;
  /** Iniciais quando não há foto. */
  mark: string;
  bg: string;
  ink: string;
  share?: string;
  className?: string;
  style?: CSSProperties;
};

/** Foto redonda de artista (Deezer), com as iniciais quando não há foto. */
export function Photo({ image, mark, bg, ink, share, className = "", style }: PhotoProps) {
  return (
    <span className={`ph ${className}`.trim()} data-share={share} style={{ background: bg, color: ink, ...style }}>
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- foto externa (Deezer), sem otimização do Next
        <img src={image} alt="" crossOrigin="anonymous" draggable={false} />
      ) : (
        mark
      )}
    </span>
  );
}
