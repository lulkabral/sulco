import type { CSSProperties, ReactNode } from "react";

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
};

type CoverProps = CoverArt & {
  /** Objeto que atravessa de uma cena para a outra (`data-share`). */
  share?: string;
  className?: string;
  style?: CSSProperties;
};

/** Capa de disco: a imagem real ou, sem ela, a capa desenhada do protótipo. */
export function Cover({ image, bg, accent, mark, ink, share, className = "", style }: CoverProps) {
  return (
    <div
      className={`cover ${className}`.trim()}
      data-share={share}
      style={{ "--a": bg, "--b": accent ?? bg, color: ink, ...style } as CSSProperties}
    >
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- capa externa desenhada no canvas também (CORS)
        <img src={image} alt="" crossOrigin="anonymous" draggable={false} />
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
