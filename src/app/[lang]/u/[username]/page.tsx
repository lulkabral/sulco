import { ChooseAnotherPeriod } from "@/components/PeriodPicker";
import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { artistPictures } from "@/lib/artist-image";
import { GRID_MAX_ITEMS } from "@/lib/grid/layout";
import { gridLists } from "@/lib/grid/lists";
import { connection } from "next/server";
import { Suspense } from "react";
import { AccentScope } from "@/components/AccentScope";
import { ErrorState } from "@/components/ErrorState";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { LogoLink } from "@/components/Logo";
import { PeriodSelector } from "@/components/PeriodSelector";
import { ListsSkeleton, ProfileSkeleton } from "@/components/ProfileSkeleton";
import { ProfileTabs } from "@/components/ProfileTabs";
import { QuickUserSwitch } from "@/components/QuickUserSwitch";
import { ThemeToggle } from "@/components/ThemeToggle";
import { UserHeader } from "@/components/UserHeader";
import { getI18n } from "@/i18n/server";
import { GENRE_ARTISTS } from "@/lib/genres";
import {
  getChart,
  getScrobbleTotal,
  getTop,
  getTopGenres,
  getUserInfo,
} from "@/lib/lastfm/client";
import { LastfmError } from "@/lib/lastfm/errors";
import type { ErrorCode, TopAlbum, TopArtist, TopTrack, TopType } from "@/lib/lastfm/types";
import { validateUsername } from "@/lib/lastfm/validate";
import { createLimiter, type Limiter } from "@/lib/limiter";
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
  computeRankChanges,
  PREV_CHART_LIMIT,
  previousUiPeriodRange,
  rankKey,
} from "@/lib/rank-change";
import { dayRangeLabel, isDayRangeAllowed } from "@/lib/day-range";
import { currentMonthsSince, currentYearsSince, monthLabel, parseYearId, yearLabel } from "@/lib/months";
import { parseTab, type Tab } from "@/lib/tabs";
import { parseTopsCard, type TopsCardKind } from "@/lib/tops-card/prefs";

// Cada aba do palco e a vista de mês/ano carregam sob demanda para o navegador só baixar o que está aberto.
const stageLoading = () => <ListsSkeleton />;
const AlbumGrid = dynamic(() => import("@/components/AlbumGrid").then((m) => m.AlbumGrid), { loading: stageLoading });
const MonthView = dynamic(() => import("@/components/MonthView").then((m) => m.MonthView), { loading: stageLoading });
const RecapImage = dynamic(() => import("@/components/RecapImage").then((m) => m.RecapImage), { loading: stageLoading });
const TopsImage = dynamic(() => import("@/components/TopsImage").then((m) => m.TopsImage), { loading: stageLoading });
const CaixoteEditor = dynamic(() => import("@/components/caixote/CaixoteEditor").then((m) => m.CaixoteEditor), {
  loading: stageLoading,
});
const Overview = dynamic(() => import("@/components/overview/Overview").then((m) => m.Overview), { loading: stageLoading });

/** Itens das listas da Visão geral e dos cards de Tops. */
const EXPANDED_LIMIT = 20;
/** Álbuns buscados fora da Grade (Visão geral, Recap e Tops). A Grade busca GRID_MAX_ITEMS. */
const ALBUM_LIMIT = 25;
/** Itens na imagem do recap: até 15 artistas (Lineup), 5 músicas e 9 álbuns (Mosaico). */
const RECAP_ARTISTS = 15;
const RECAP_TRACKS = 5;
/** Músicas usadas para estimar os minutos (as mesmas da lista "Músicas"). */
const MINUTE_SAMPLE = 10;
const RECAP_ALBUMS = 9;
/** Capas na faixa do topo da página. */
const HEADER_COVERS = 20;
/** Chamadas ao Last.fm ao mesmo tempo na página inteira (regra do projeto: 3 a 4). */
const PAGE_CONCURRENCY = 4;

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

/**
 * Os três tops e o total de scrobbles do período. Começa a buscar na hora em que é chamada:
 * quem precisa espera a promessa. Em "Todo o tempo" o total já vem no perfil (aqui, null), e
 * ele só é preciso no recap, na Visão geral e nos Tops (a porcentagem do nº 1).
 */
function loadTops(username: string, period: UiPeriod, tab: Tab, gate: Limiter) {
  const needsTotal = (tab === "recap" || tab === "overview" || tab === "tops") && period !== "overall";
  const range = currentPeriodRange(period);
  // Só a Grade precisa das listas compridas (até 10x10), numa chamada de cada, como as outras abas.
  const grid = tab === "grade";
  // A ordem é a da fila. Os artistas por último: nos 30 dias (o padrão) o topo da página já pediu
  // essa mesma lista, e a chamada é aproveitada sem ocupar o lugar de outra.
  const tracks = gate(() => getTop(username, "tracks", period, EXPANDED_LIMIT));
  const albums = gate(() => getTop(username, "albums", period, grid ? GRID_MAX_ITEMS : ALBUM_LIMIT));
  const total = needsTotal ? gate(() => getScrobbleTotal(username, range.from, range.to)) : null;
  // 20 artistas: a lista abre em 10 (expande até 20) e o cálculo de gêneros usa todos.
  const artists = gate(() => getTop(username, "artists", period, grid ? GRID_MAX_ITEMS : GENRE_ARTISTS));
  const tops = Promise.all([artists, tracks, albums, total]);
  // Quem espera trata o erro; isto só evita o aviso de erro "sem dono" se ninguém chegar a esperar
  // (ex.: usuário inexistente).
  tops.catch(() => {});
  return tops;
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

  // As datas dos períodos dependem de hoje: `connection()` diz ao Next que isto roda a cada pedido.
  await connection();
  // Uma fila só para a página inteira: nunca mais de 4 chamadas ao Last.fm ao mesmo tempo.
  const gate = createLimiter(PAGE_CONCURRENCY);

  let user;
  let tops: ReturnType<typeof loadTops> | null = null;
  let covers: string[] = [];
  let topArtist: string | null = null;
  try {
    // 2 chamadas juntas: dados do usuário e capas do último ano para a faixa do topo
    // (a faixa não muda ao trocar de período). Pede ALBUM_LIMIT (25) para bater no mesmo
    // cache de TopLists quando o período escolhido for "Último ano".
    // A 3ª chamada (artistas dos últimos 30 dias) é a mesma do período padrão: o cache é dividido
    // com TopLists. Ela dá a linha "Quem mais tocou nos últimos 30 dias" no topo.
    const header = Promise.all([
      gate(() => getUserInfo(username.value)),
      gate(() => getTop(username.value, "albums", "12month", ALBUM_LIMIT)).catch(() => null),
      gate(() => getTop(username.value, "artists", "1month", GENRE_ARTISTS)).catch(() => null),
    ]);
    // As listas do período começam junto com o topo, em vez de esperar por ele. Mês, ano e dias
    // livres são montados no navegador, e o Caixote não usa nada disso.
    if (tab !== "caixote" && (!rawPeriod || UI_PERIODS.some((p) => p.value === rawPeriod))) {
      tops = loadTops(username.value, period, tab, gate);
    }
    const [info, topAlbums, recentArtists] = await header;
    topArtist = ((recentArtists?.items ?? []) as TopArtist[])[0]?.name ?? null;
    user = info;
    covers = ((topAlbums?.items ?? []) as TopAlbum[])
      .slice(0, HEADER_COVERS)
      .map((a) => a.imageUrl)
      .filter((url): url is string => url !== null);
  } catch (err) {
    return <ErrorState code={errorCodeOf(err)} username={username.value} />;
  }

  // "Escolher mês ou ano": os meses fechados vão do cadastro até o mês passado.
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
      <UserHeader user={user} covers={covers} topArtist={topArtist} />
      {/* Abas e período (o calendário fica guardado na gaveta do botão de período). No celular, as 4 abas
          ocupam a linha toda e o período desce para a linha de baixo. */}
      <div className="flex flex-wrap items-center gap-2.5">
        <ProfileTabs username={user.username} current={tab} period={chosenPeriod} />
        {/* O Caixote não depende de período: a pessoa monta do zero. */}
        {tab !== "caixote" && (
          <PeriodSelector
            username={user.username}
            current={current}
            tab={tab}
            months={months}
            years={years}
            registeredAt={user.registeredAt}
          />
        )}
      </div>
      {tab === "caixote" ? (
        // Começa vazio (ou com o que a pessoa já montou neste aparelho): nada do Last.fm aqui.
        <CaixoteEditor />
      ) : history ? (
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
            chosenPeriod={chosenPeriod}
            // Endereço com um período que não existe: cai no padrão, e a busca começa aqui.
            tops={tops ?? loadTops(username.value, period, tab, gate)}
            gate={gate}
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
  /** Período escolhido pela pessoa (para os links das outras abas), ou undefined. */
  chosenPeriod?: string;
  /** Tops e total do período, já em andamento (loadTops). */
  tops: ReturnType<typeof loadTops>;
  /** Fila de chamadas da página. */
  gate: Limiter;
};

async function TopLists({
  username,
  period,
  tab,
  initialCard,
  registeredAt,
  lifetimeTotal,
  chosenPeriod,
  tops,
  gate,
}: TopListsProps) {
  const { lang, t } = await getI18n();
  const label = periodLabel(period, lang);
  const range = currentPeriodRange(period, registeredAt);

  let artists, tracks, albums, total;
  try {
    [artists, tracks, albums, total] = await tops;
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

  // As listas compridas (100) são só da Grade; o resto usa o começo delas.
  const allAlbums = albums.items as TopAlbum[];
  const allArtists = artists.items as TopArtist[];
  const albumItems = allAlbums.slice(0, ALBUM_LIMIT);
  const artistItems = allArtists.slice(0, GENRE_ARTISTS);
  const trackItems = tracks.items as TopTrack[];

  // Comparação com o período anterior e gêneros: em segundo plano, sem atrasar a tela. As listas
  // aparecem já, e cada parte recebe a sua "promessa". Tudo passa pela fila da página (4 por vez);
  // os 3 gráficos entram primeiro, juntos, e as até 20 buscas de tags dos gêneros em seguida.
  // Só a Visão geral mostra as setas: nas abas de imagem, nenhuma chamada a mais.
  const prevRange = tab === "overview" ? previousUiPeriodRange(period, range, registeredAt) : null;
  const displayedArtists = artistItems.slice(0, EXPANDED_LIMIT);
  const displayedTracks = trackItems.slice(0, EXPANDED_LIMIT);
  const displayedAlbums = albumItems.slice(0, EXPANDED_LIMIT);

  const previousChart = <T,>(type: TopType): Promise<T[] | null> | null =>
    prevRange
      ? gate(() => getChart(username, type, prevRange.from, prevRange.to, PREV_CHART_LIMIT)).then(
          (r) => r.items as T[],
          () => null,
        )
      : null;
  const prevArtistsP = previousChart<TopArtist>("artists");
  const prevTracksP = previousChart<TopTrack>("tracks");
  const prevAlbumsP = previousChart<TopAlbum>("albums");
  const genres = getTopGenres(
    artistItems.map((a) => ({ name: a.name, playcount: a.playcount })),
    gate,
  );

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
  if (tab === "overview") {
    const artistPics = artistPictures(displayedArtists, albumItems, trackItems);
    return (
      <Overview
        username={username}
        period={chosenPeriod}
        cardPeriod={period}
        periodLabel={label}
        range={range}
        total={period === "overall" ? lifetimeTotal : (total ?? 0)}
        artistCount={artists.total}
        albumCount={albums.total}
        trackCount={tracks.total}
        artists={displayedArtists.map((a, i) => ({
          rank: a.rank,
          name: a.name,
          artist: "",
          playcount: a.playcount,
          image: artistPics[i].image,
          lookup: artistPics[i].lookup,
        }))}
        tracks={displayedTracks.map((tr) => ({
          rank: tr.rank,
          name: tr.name,
          artist: tr.artist,
          playcount: tr.playcount,
          image: tr.imageUrl ?? null,
          lookup: tr.imageUrl ? undefined : { type: "track", artist: tr.artist, name: tr.name },
        }))}
        albums={albumItems.map((al) => ({
          rank: al.rank,
          name: al.name,
          artist: al.artist,
          playcount: al.playcount,
          image: al.imageUrl,
          lookup: al.imageUrl ? undefined : { type: "album", artist: al.artist, name: al.name },
        }))}
        changes={{ artists: artistChanges, tracks: trackChanges, albums: albumChanges }}
        genres={genres}
      />
    );
  }

  return (
    <>
      {tab === "grade" ? (
        <AlbumGrid
          username={username}
          period={period}
          periodLabel={label}
          {...gridLists(allAlbums, allArtists, trackItems)}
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
          total={period === "overall" ? lifetimeTotal : (total ?? null)}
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
          counts={{ artists: artists.total, albums: albums.total, tracks: tracks.total }}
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
    </>
  );
}
