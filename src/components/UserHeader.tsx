import Image from "next/image";
import type { CSSProperties } from "react";
import { getI18n } from "@/i18n/server";
import { formatNumber, yearOf } from "@/lib/format";
import { thumbUrl } from "@/lib/grid/layout";
import type { UserInfo } from "@/lib/lastfm/types";
import { Marquee } from "./Marquee";
import { OvImage } from "./overview/parts";

type Props = {
  user: UserInfo;
  /** Capas dos álbuns mais ouvidos (do último ano), para a faixa do topo. */
  covers: string[];
  /** Artista mais ouvido nos últimos 30 dias (linha embaixo do nome); null esconde a linha. */
  topArtist?: string | null;
};

/**
 * Topo da página do usuário, como a capa de um disco: as capas do ano passam de ponta a ponta,
 * a foto entra redonda por cima delas, o nome fica grande ao lado e, embaixo, os números
 * e quem mais tocou nos últimos 30 dias. Sem cartão em volta (decisão do dono, 06/12/2026).
 */
export async function UserHeader({ user, covers, topArtist = null }: Props) {
  const { lang, t } = await getI18n();
  const since = yearOf(user.registeredAt);
  // O nome diminui até caber ao lado da foto (o Last.fm aceita até 15 letras).
  const chars = Math.max(4, user.username.length);
  const nameStyle = {
    "--fit-s": `calc((100vw - 150px) / ${(chars * 0.56).toFixed(2)})`,
    "--fit-l": `calc((min(100vw, 88rem) - 300px) / ${(chars * 0.56).toFixed(2)})`,
  } as CSSProperties;

  return (
    <section className="-mx-4 -mt-4 sm:-mx-6 sm:-mt-6 lg:mx-0 lg:mt-0">
      <div className="relative overflow-hidden lg:rounded-[22px]">
        <div className="sm:hidden">
          <Marquee covers={covers} size={120} seconds={Math.max(56, covers.length * 5)} />
        </div>
        <div className="hidden sm:block">
          <Marquee covers={covers} size={170} seconds={Math.max(64, covers.length * 6)} />
        </div>
        {/* Degradê curto que leva das capas até a foto e o nome. */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-11 bg-linear-to-b from-transparent to-room sm:h-16" />
      </div>

      <div className="relative z-10 -mt-[52px] flex items-start gap-3.5 px-4 sm:-mt-[72px] sm:gap-6 sm:px-6 lg:px-8">
        <div className="relative size-[104px] shrink-0 overflow-hidden rounded-full bg-card-2 shadow-xl shadow-black/40 ring-[5px] ring-room sm:size-[150px]">
          {user.avatarUrl ? (
            <Image
              src={thumbUrl(user.avatarUrl)}
              alt=""
              width={150}
              height={150}
              loading="eager"
              className="size-full object-cover"
            />
          ) : (
            <span className="flex size-full items-center justify-center text-4xl font-extrabold uppercase text-soft sm:text-6xl">
              {user.username.charAt(0)}
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1 pt-[58px] sm:pt-[84px]">
          <h1
            style={nameStyle}
            className="truncate text-[min(52px,var(--fit-s))] leading-[0.98] font-extrabold tracking-[-0.05em] text-ink sm:text-[min(80px,var(--fit-l))]"
          >
            {user.username}
          </h1>
          <p className="mt-2 flex flex-wrap gap-x-3.5 gap-y-1 text-[15px] text-soft sm:text-[17px]">
            <span>
              <span className="font-extrabold text-ink tabular-nums">{formatNumber(user.playcount, lang)}</span>{" "}
              {t.units.scrobbles}
            </span>
            {since && <span className="tabular-nums">{t.profile.sinceYear(since)}</span>}
          </p>
        </div>
      </div>

      {topArtist && (
        <p className="mt-4 flex items-center gap-2.5 px-4 text-[15px] text-soft sm:px-6 sm:text-[17px] lg:px-8">
          <OvImage
            image={null}
            lookup={{ type: "artist", artist: topArtist, name: topArtist }}
            name={topArtist}
            size={174}
            position="center 22%"
            className="size-[30px] shrink-0 rounded-full"
          />
          <span className="min-w-0">
            {t.profile.topArtistRecent} <strong className="font-extrabold text-ink">{topArtist}</strong>
          </span>
        </p>
      )}
    </section>
  );
}
