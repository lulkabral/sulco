import { ChooseAnotherPeriod } from "@/components/PeriodPicker";
import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { artistPictures } from "@/lib/artist-image";
import { connection } from "next/server";
import { Suspense } from "react";
import { AccentScope } from "@/components/AccentScope";
import { AlbumTopList } from "@/components/AlbumTopList";
import { ErrorState } from "@/components/ErrorState";
import { GenreList } from "@/components/GenreList";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { LogoLink } from "@/components/Logo";
import { PeriodHighlights } from "@/components/PeriodHighlights";
import { PeriodSelector } from "@/components/PeriodSelector";
import { ProfileLists } from "@/components/ProfileLists";
import { ListsSkeleton, ProfileSkeleton } from "@/components/ProfileSkeleton";
import { ProfileTabs } from "@/components/ProfileTabs";
import { QuickUserSwitch } from "@/components/QuickUserSwitch";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TopList } from "@/components/TopList";
import { UserHeader } from "@/components/UserHeader";
import { getI18n } from "@/i18n/server";
import { GENRE_ARTISTS } from "@/lib/genres";
import { getChart, getQuickTopGenres, getScrobbleTotal, getTop, getTopGenres, getUserInfo } from "@/lib/lastfm/client";
import { LastfmError } from "@/lib/lastfm/errors";
import type { ErrorCode, TopAlbum, TopArtist, TopTrack } from "@/lib/lastfm/types";
import { validateUsername } from "@/lib/lastfm/validate";
import {
  DEFAULT_GRID_PERIOD,
  DEFAULT_UI_PERIOD,
  parseUiPeriod,
  periodLabel,
  currentPeriodRange,
  UI_PERIODS,
  type UiPeriod,
} from "@/lib/periods";
import {
  computeGenreRankChanges,
  computeRankChanges,
  PREV_CHART_LIMIT,
  PREV_GENRE_ARTISTS,
  PREV_GENRE_LIMIT,
  previousUiPeriodRange,
  rankKey,
} from "@/lib/rank-change";
import { dayRangeLabel, isDayRangeAllowed } from "@/lib/day-range";
import { currentMonthsSince, currentYearsSince, monthLabel, parseYearId, yearLabel } from "@/lib/months";
import { parseTab, userPageHref, type Tab } from "@/lib/tabs";
import { parseTopsCard, type TopsCardKind } from "@/lib/tops-card/prefs";

// Cada aba do palco e a vista de mês/ano carregam sob demanda para o navegador só baixar o que está aberto.
const stageLoading = () => <ListsSkeleton />;
const AlbumGrid = dynamic(() => import("@/components/AlbumGrid").then((m) => m.AlbumGrid), { loading: stageLoading });
const MonthView = dynamic(() => import("@/components/MonthView").then((m) => m.MonthView), { loading: stageLoading });
const RecapImage = dynamic(() => import("@/components/RecapImage").then((m) => m.RecapImage), { loading: stageLoading });
const TopsImage = dynamic(() => import("@/components/TopsImage").then((m) => m.TopsImage), { loading: stageLoading });

/** Quantos itens abrem por padrão nas listas; o botão "Ver até o #20" expande até EXPANDED_LIMIT. */
const LIST_LIMIT = 10;
const EXPANDED_LIMIT = 20;
/** Álbuns buscados: o bastante para a grade 5x5. */
const ALBUM_LIMIT = 25;
/** Itens na imagem do recap: até 15 artistas (Lineup), 5 músicas e 9 álbuns (Mosaico). */
const RECAP_ARTISTS = 15;
const RECAP_TRACKS = 5;
/** Músicas usadas para estimar os minutos (as mesmas da lista "Músicas"). */
const MINUTE_SAMPLE = 10;
const RECAP_ALBUMS = 9;
/** Capas na faixa do topo da página. */
const HEADER_COVERS = 20;

export async function generateMetadata({ params }: PageProps<"/[lang]/u/[username]">): Promise<Metadata> {
  const username = validateUsername(safeDecode((await params).username));
  const { t } = await getI18n();
  return {
    title: username.ok ? username.value : t.profile.fallbackTitle,
    description: username.ok ? t.profile.metaDescription(username.value) : undefined,
    // Páginas de usuário não entram em buscadores (o username fica fora do Google).
    robots: { index: false, follow: true },
  };
}

// O username e o período só são conhecidos na hora do pedido,
// então tudo que depende deles fica dentro de <Suspense>.
export default function UserPage({ params, searchParams }: PageProps<"/[lang]/u/[username]">) {
  return (
    <main id="conteudo" className="flex w-full flex-1 flex-col">
      <header className="border-b border-rule">
        <div className="mx-auto flex h-14 max-w-[88rem] items-center justify-between gap-2 px-4 sm:px-6 lg:px-10">
          <LogoLink />
          <div className="flex items-center gap-2">
            <QuickUserSwitch />
            <ThemeToggle />
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-[88rem] flex-1 flex-col gap-5 px-4 pb-10 pt-4 sm:px-6 sm:pt-6 lg:px-10">
        <Suspense fallback={<ProfileSkeleton />}>
          <Profile params={params} searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

function errorCodeOf(err: unknown): ErrorCode {
  return err instanceof LastfmError ? err.code : "LASTFM_DOWN";
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

async function Profile({ params, searchParams }: Pick<PageProps<"/[lang]/u/[username]">, "params" | "searchParams">) {
  const { username: rawUsername } = await params;
  const query = await searchParams;
  const tab = parseTab(query.tab);
  const card = parseTopsCard(query.card);
  const rawPeriod = Array.isArray(query.period) ? query.period[0] : query.period;
  const period = parseUiPeriod(query.period, tab === "grade" ? DEFAULT_GRID_PERIOD : DEFAULT_UI_PERIOD);

  const { lang } = await getI18n();
  const username = validateUsername(safeDecode(rawUsername));
  if (!username.ok) {
    return <ErrorState code="BAD_REQUEST" username={safeDecode(rawUsername)} />;
  }

  let user;
  let covers: string[] = [];
  try {
    // 2 chamadas juntas: dados do usuário e capas do último ano para a faixa do topo
    // (a faixa não muda ao trocar de período). Pede ALBUM_LIMIT (25) para bater no mesmo
    // cache de TopLists quando o período escolhido for "Último ano".
    const [info, topAlbums] = await Promise.all([
      getUserInfo(username.value),
      getTop(username.value, "albums", "12month", ALBUM_LIMIT).catch(() => null),
    ]);
    user = info;
    covers = ((topAlbums?.items ?? []) as TopAlbum[])
      .slice(0, HEADER_COVERS)
      .map((a) => a.imageUrl)
      .filter((url): url is string => url !== null);
  } catch (err) {
    return <ErrorState code={errorCodeOf(err)} username={username.value} />;
  }

  // "Escolher mês ou ano": os meses fechados vão do cadastro até o mês passado.
  // Dependem da data de hoje: `connection()` diz ao Next que isto roda a cada pedido.
  await connection();
  const months = currentMonthsSince(user.registeredAt);
  const years = currentYearsSince(user.registeredAt);
  // Mês fechado ("2026-10") ou ano ("2025"), só se estiverem nessas listas;
  // senão, um período do Last.fm.
  const month = rawPeriod && (months as string[]).includes(rawPeriod) ? rawPeriod : null;
  const yearNumber = parseYearId(rawPeriod);
  const year = yearNumber !== null && years.includes(yearNumber) ? yearNumber : null;
  // Dias livres ("2026-10-10_2026-10-20"), do cadastro até hoje.
  const days = rawPeriod && isDayRangeAllowed(rawPeriod, user.registeredAt, new Date()) ? rawPeriod : null;
  const history = month ?? (year !== null ? String(year) : days);
  // O ano mais recente da lista é o corrente: ele ainda está "até agora".
  const historyLabel = month
    ? monthLabel(month, lang)
    : year !== null
      ? yearLabel(year, year === years[0], lang)
      : days
        ? dayRangeLabel(days, lang)
        : "";
  const current = history ?? period;
  // Só repassamos o período para a outra aba se a pessoa escolheu um (cada aba tem seu padrão).
  const chosenPeriod = history ?? (UI_PERIODS.some((p) => p.value === rawPeriod) ? period : undefined);

  return (
    // O destaque do palco segue a paleta escolhida para a imagem (quando passa no contraste).
    <AccentScope tab={tab}>
      <UserHeader user={user} covers={covers} />
      {/* Abas e período numa linha só (o calendário fica guardado na gaveta do botão de período). */}
      <div className="flex items-center gap-2.5">
        <ProfileTabs username={user.username} current={tab} period={chosenPeriod} />
        <PeriodSelector
          username={user.username}
          current={current}
          tab={tab}
          months={months}
          years={years}
          registeredAt={user.registeredAt}
        />
      </div>
      {history ? (
        // Mês, ano ou dias escolhidos no calendário: os dados são montados no navegador (SPEC, "Mês fechado").
        <MonthView
          key={history}
          username={user.username}
          period={history}
          label={historyLabel}
          tab={tab}
          initialCard={card}
          registeredAt={user.registeredAt}
        />
      ) : (
        // key: ao trocar de período mostra o esqueleto; ao trocar de aba, a tela atual fica até a nova chegar
        <Suspense key={period} fallback={<ListsSkeleton />}>
          <TopLists
            username={user.username}
            period={period}
            tab={tab}
            initialCard={card}
            registeredAt={user.registeredAt}
            lifetimeTotal={user.playcount}
          />
        </Suspense>
      )}
    </AccentScope>
  );
}

type TopListsProps = {
  username: string;
  period: UiPeriod;
  tab: Tab;
  initialCard: TopsCardKind | null;
  /** Data de cadastro (início de "Todo o tempo"). */
  registeredAt: number;
  /** Total de scrobbles da vida inteira (já vem no perfil). */
  lifetimeTotal: number;
};

async function TopLists({ username, period, tab, initialCard, registeredAt, lifetimeTotal }: TopListsProps) {
  const { lang, t } = await getI18n();
  const label = periodLabel(period, lang);
  // O intervalo depende da hora atual: `connection()` diz ao Next que isto roda a cada pedido.
  await connection();
  const range = currentPeriodRange(period, registeredAt);
  // Em "Todo o tempo" o total já veio no perfil: não precisa da chamada extra.
  const needsTotal = tab === "recap" && period !== "overall";

  let artists, tracks, albums, total;
  try {
    // Até 4 chamadas ao mesmo tempo (limite do projeto). O total só é preciso no recap.
    [artists, tracks, albums, total] = await Promise.all([
      // 20 artistas: a lista abre em 10 (expande até 20) e o cálculo de gêneros usa todos.
      getTop(username, "artists", period, GENRE_ARTISTS),
      getTop(username, "tracks", period, EXPANDED_LIMIT),
      getTop(username, "albums", period, ALBUM_LIMIT),
      needsTotal ? getScrobbleTotal(username, range.from, range.to) : null,
    ]);
  } catch (err) {
    return <ErrorState code={errorCodeOf(err)} username={username} />;
  }

  if (artists.items.length === 0 && tracks.items.length === 0 && albums.items.length === 0) {
    return (
      <div className="rounded-[24px] border border-line bg-card p-6">
        <h2 className="text-lg font-extrabold tracking-tight text-ink">{t.profile.noMusicTitle}</h2>
        <p className="mt-1 text-soft">{t.profile.noMusicBody(label)}</p>
        <ChooseAnotherPeriod />
      </div>
    );
  }

  const albumItems = albums.items as TopAlbum[];
  const artistItems = artists.items as TopArtist[];
  const trackItems = tracks.items as TopTrack[];
  const artistPics = artistPictures(artistItems, albumItems, trackItems);
  // Para as bolinhas dos gêneros: os artistas que entram no cálculo (até 20).
  const artistPicsByName = Object.fromEntries(artistItems.map((a, i) => [a.name, artistPics[i]]));

  // Começa o cálculo de gêneros (até 20 buscas de tags, 3 por vez) sem esperar:
  // as listas aparecem já, e a lista de gêneros e a imagem do recap recebem a "promessa".
  const genres = getTopGenres(
    artistItems.map((a) => ({ name: a.name, playcount: a.playcount })),
  );

  // Comparação com o período anterior (em segundo plano, sem atrasar a tela).
  // Roda 1 gráfico por vez (somado às 3 de gêneros = máx. 4 simultâneas); os gêneros
  // anteriores só começam depois dos atuais, reaproveitando as tags já em cache.
  const prevRange = previousUiPeriodRange(period, range, registeredAt);
  const displayedArtists = artistItems.slice(0, EXPANDED_LIMIT);
  const displayedTracks = trackItems.slice(0, EXPANDED_LIMIT);
  const displayedAlbums = albumItems.slice(0, EXPANDED_LIMIT);

  const prevArtistsP = prevRange
    ? getChart(username, "artists", prevRange.from, prevRange.to, PREV_CHART_LIMIT)
        .then((r) => r.items as TopArtist[])
        .catch(() => null)
    : null;
  const prevTracksP = prevArtistsP
    ? prevArtistsP.then(() =>
        getChart(username, "tracks", prevRange!.from, prevRange!.to, PREV_CHART_LIMIT)
          .then((r) => r.items as TopTrack[])
          .catch(() => null),
      )
    : null;
  const prevAlbumsP = prevTracksP
    ? prevTracksP.then(() =>
        getChart(username, "albums", prevRange!.from, prevRange!.to, PREV_CHART_LIMIT)
          .then((r) => r.items as TopAlbum[])
          .catch(() => null),
      )
    : null;

  const artistChanges = prevArtistsP
    ? prevArtistsP.then((prev) =>
        prev
          ? computeRankChanges(
              displayedArtists,
              prev,
              (a) => rankKey(a.name),
              (a) => rankKey(a.name),
              (a) => a.rank,
              (a) => a.rank,
            )
          : null,
      )
    : undefined;
  const trackChanges = prevTracksP
    ? prevTracksP.then((prev) =>
        prev
          ? computeRankChanges(
              displayedTracks,
              prev,
              (tr) => rankKey(tr.artist, tr.name),
              (tr) => rankKey(tr.artist, tr.name),
              (tr) => tr.rank,
              (tr) => tr.rank,
            )
          : null,
      )
    : undefined;
  const albumChanges = prevAlbumsP
    ? prevAlbumsP.then((prev) =>
        prev
          ? computeRankChanges(
              displayedAlbums,
              prev,
              (a) => rankKey(a.artist, a.name),
              (a) => rankKey(a.artist, a.name),
              (a) => a.rank,
              (a) => a.rank,
            )
          : null,
      )
    : undefined;
  const genreChanges = prevArtistsP
    ? Promise.all([genres, prevArtistsP]).then(async ([curr, prevArtists]) => {
        if (!curr || curr.length === 0 || !prevArtists || prevArtists.length === 0) return null;
        const prevGenres = await getQuickTopGenres(
          prevArtists.slice(0, PREV_GENRE_ARTISTS).map((a) => ({ name: a.name, playcount: a.playcount })),
          PREV_GENRE_LIMIT,
        );
        return prevGenres ? computeGenreRankChanges(curr, prevGenres) : null;
      })
    : undefined;

  const cardHref = (kind: TopsCardKind) => `${userPageHref(username, "tops", period, lang, kind)}#palco`;

  return (
    <>
      {tab === "grade" ? (
        <AlbumGrid
          username={username}
          period={period}
          periodLabel={label}
          albums={albumItems.map((a) => ({
            name: a.name,
            artist: a.artist,
            playcount: a.playcount,
            imageUrl: a.imageUrl,
          }))}
        />
      ) : tab === "tops" ? (
        <TopsImage
          username={username}
          period={period}
          periodLabel={label}
          initialCard={initialCard}
          artists={displayedArtists.map((a) => ({ rank: a.rank, name: a.name, playcount: a.playcount }))}
          tracks={displayedTracks.map((tr) => ({
            rank: tr.rank,
            name: tr.name,
            artist: tr.artist,
            playcount: tr.playcount,
            imageUrl: tr.imageUrl,
          }))}
          albums={displayedAlbums.map((al) => ({
            rank: al.rank,
            name: al.name,
            artist: al.artist,
            playcount: al.playcount,
            imageUrl: al.imageUrl,
          }))}
          genres={genres}
        />
      ) : (
        <RecapImage
          username={username}
          period={period}
          periodLabel={label}
          from={range.from}
          to={range.to}
          total={period === "overall" ? lifetimeTotal : (total ?? 0)}
          genres={genres}
          artists={artistItems
            .slice(0, RECAP_ARTISTS)
            .map((a) => ({ name: a.name, playcount: a.playcount }))}
          tracks={trackItems
            .slice(0, RECAP_TRACKS)
            .map((t) => ({ name: t.name, artist: t.artist, playcount: t.playcount }))}
          minuteSample={trackItems
            .slice(0, MINUTE_SAMPLE)
            .map((t) => ({ name: t.name, artist: t.artist, playcount: t.playcount }))}
          albums={albumItems.slice(0, RECAP_ALBUMS).map((a) => ({
            name: a.name,
            artist: a.artist,
            playcount: a.playcount,
            imageUrl: a.imageUrl,
          }))}
        />
      )}
      <ProfileLists
        artists={
          <TopList
            title={t.lists.artists}
            icon="artists"
            shape="round"
            variant="artists"
            initialLimit={LIST_LIMIT}
            changes={artistChanges}
            cardHref={cardHref("artists")}
            items={displayedArtists.map((a, i) => ({
              rank: a.rank,
              name: a.name,
              playcount: a.playcount,
              url: a.url,
              image: artistPics[i].image,
              lookup: artistPics[i].lookup,
            }))}
          />
        }
        tracks={
          <TopList
            title={t.lists.tracks}
            icon="tracks"
            variant="tracks"
            initialLimit={LIST_LIMIT}
            changes={trackChanges}
            cardHref={cardHref("tracks")}
            items={displayedTracks.map((t) => ({
              rank: t.rank,
              name: t.name,
              detail: t.artist,
              playcount: t.playcount,
              url: t.url,
              image: t.imageUrl ?? null,
              lookup: { type: "track", artist: t.artist, name: t.name },
            }))}
          />
        }
        albums={
          <AlbumTopList
            initialLimit={LIST_LIMIT}
            changes={albumChanges}
            cardHref={cardHref("albums")}
            items={displayedAlbums.map((a) => ({
              rank: a.rank,
              name: a.name,
              detail: a.artist,
              playcount: a.playcount,
              url: a.url,
              image: a.imageUrl,
              lookup: { type: "album", artist: a.artist, name: a.name },
            }))}
          />
        }
        genres={<GenreList genres={genres} images={artistPicsByName} changes={genreChanges} cardHref={cardHref("genres")} />}
        highlights={
          <PeriodHighlights
            artists={displayedArtists.map((a) => ({ rank: a.rank, name: a.name, playcount: a.playcount }))}
            tracks={displayedTracks.map((tr) => ({
              rank: tr.rank,
              name: tr.name,
              artist: tr.artist,
              playcount: tr.playcount,
            }))}
            albums={displayedAlbums.map((al) => ({
              rank: al.rank,
              name: al.name,
              artist: al.artist,
              playcount: al.playcount,
            }))}
            totalScrobbles={period === "overall" ? lifetimeTotal : total}
            changes={{
              artists: artistChanges,
              tracks: trackChanges,
              albums: albumChanges,
            }}
          />
        }
      />
    </>
  );
}
