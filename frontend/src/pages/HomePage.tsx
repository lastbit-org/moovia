import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Flame, Sparkles, Trophy, Clapperboard, CalendarClock, Tv, Bookmark, Radio, ListOrdered } from "lucide-react";
import { genresQuery, listQuery, trendingQuery } from "../api/queries";
import { Hero, HeroSkeleton } from "../components/Hero";
import { MediaCard } from "../components/MediaCard";
import { MediaRow } from "../components/MediaRow";
import { ErrorState } from "../components/States";
import { CURATED_LISTS } from "../data/lists";
import { useCuratedList } from "../hooks/useCuratedList";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { daysUntil, formatDate } from "../lib/format";
import { toSummary, useLibrary } from "../lib/library";

const HERO_SIZE = 6;

export function HomePage() {
  useDocumentTitle();
  const [period, setPeriod] = useState<"day" | "week">("day");

  const heroQ = useQuery(trendingQuery("all", "day"));
  const trendingQ = useQuery({ ...trendingQuery("all", period), placeholderData: (prev) => prev });
  const popularMovies = useQuery(listQuery("movie", "popular"));
  const popularTv = useQuery(listQuery("tv", "popular"));
  const nowPlaying = useQuery(listQuery("movie", "now_playing"));
  const upcoming = useQuery(listQuery("movie", "upcoming"));
  const topRated = useQuery(listQuery("movie", "top_rated"));
  const onAir = useQuery(listQuery("tv", "on_the_air"));
  const movieGenres = useQuery(genresQuery("movie"));
  const tvGenres = useQuery(genresQuery("tv"));

  const genreNames = useMemo(() => {
    const map = new Map<number, string>();
    for (const g of [...(tvGenres.data ?? []), ...(movieGenres.data ?? [])]) map.set(g.id, g.name);
    return map;
  }, [movieGenres.data, tvGenres.data]);

  const heroItems = useMemo(
    () =>
      (heroQ.data?.results ?? [])
        .filter((i) => (i.media_type === "movie" || i.media_type === "tv") && i.backdrop_path && i.overview)
        .slice(0, HERO_SIZE),
    [heroQ.data],
  );

  const trendingItems = useMemo(
    () => (trendingQ.data?.results ?? []).filter((i) => i.media_type === "movie" || i.media_type === "tv"),
    [trendingQ.data],
  );

  // A TMDB inclui em "upcoming" filmes que já estrearam: mantém só os futuros, por data
  const upcomingItems = useMemo(
    () =>
      (upcoming.data?.results ?? [])
        .filter((m) => (daysUntil(m.release_date) ?? -1) >= 0)
        .sort((a, b) => (a.release_date ?? "").localeCompare(b.release_date ?? "")),
    [upcoming.data],
  );

  return (
    <div className="home">
      {heroQ.isPending ? (
        <HeroSkeleton />
      ) : heroQ.error ? (
        <div className="container hero-error">
          <ErrorState error={heroQ.error} onRetry={() => heroQ.refetch()} />
        </div>
      ) : (
        <Hero items={heroItems} genreNames={genreNames} />
      )}

      <div className="container home__rows">
        <MediaRow
          title={
            <>
              <Flame size={22} className="icon-accent" /> Em alta
            </>
          }
          items={trendingItems}
          mediaType="movie"
          showType
          loading={trendingQ.isPending}
          error={trendingQ.error}
          onRetry={() => trendingQ.refetch()}
          actions={
            <div className="segmented" role="tablist" aria-label="Período">
              {(["day", "week"] as const).map((w) => (
                <button key={w} type="button" role="tab" aria-selected={period === w} className={period === w ? "is-active" : ""} onClick={() => setPeriod(w)}>
                  {w === "day" ? "Hoje" : "Semana"}
                </button>
              ))}
            </div>
          }
        />

        <WatchlistRow />

        <TopListRow />

        <MediaRow
          title={<><Clapperboard size={22} className="icon-accent" /> Filmes populares</>}
          items={popularMovies.data?.results}
          mediaType="movie"
          loading={popularMovies.isPending}
          error={popularMovies.error}
          onRetry={() => popularMovies.refetch()}
          seeAllHref="/movies"
        />

        <MediaRow
          title={<><Tv size={22} className="icon-accent" /> Séries populares</>}
          items={popularTv.data?.results}
          mediaType="tv"
          loading={popularTv.isPending}
          error={popularTv.error}
          onRetry={() => popularTv.refetch()}
          seeAllHref="/tv"
        />

        <MediaRow
          title={<><Sparkles size={22} className="icon-accent" /> Nos cinemas</>}
          items={nowPlaying.data?.results}
          mediaType="movie"
          loading={nowPlaying.isPending}
          error={nowPlaying.error}
          onRetry={() => nowPlaying.refetch()}
        />

        {(upcoming.isPending || upcomingItems.length > 0) && (
          <MediaRow title={<><CalendarClock size={22} className="icon-accent" /> Em breve</>} mediaType="movie" loading={upcoming.isPending} error={upcoming.error}>
            {upcomingItems.map((m) => (
              <MediaCard key={m.id} item={m} mediaType="movie" subtitle={formatDate(m.release_date, "short")} />
            ))}
          </MediaRow>
        )}

        <GenreChips genres={movieGenres.data} />

        <MediaRow
          title={<><Trophy size={22} className="icon-accent" /> Aclamados pela crítica</>}
          items={topRated.data?.results}
          mediaType="movie"
          loading={topRated.isPending}
          error={topRated.error}
          onRetry={() => topRated.refetch()}
          seeAllHref="/movies?sort=vote_average.desc"
        />

        <MediaRow
          title={<><Radio size={22} className="icon-accent" /> Séries no ar</>}
          items={onAir.data?.results}
          mediaType="tv"
          loading={onAir.isPending}
          error={onAir.error}
          onRetry={() => onAir.refetch()}
        />
      </div>
    </div>
  );
}

function TopListRow() {
  const list = CURATED_LISTS[0];
  const { items, isPending, error, refetch } = useCuratedList(list, 20);
  return (
    <MediaRow
      title={<><ListOrdered size={22} className="icon-accent" /> {list.title}</>}
      mediaType={list.mediaType}
      loading={isPending}
      error={error}
      onRetry={() => refetch()}
      seeAllHref={`/lists/${list.slug}`}
    >
      {items.map((r) => (
        <div key={r.item.id} className="rank-card">
          <span className="rank-card__num" aria-label={`Posição ${r.rank}`}>
            {r.rank}
          </span>
          <MediaCard item={r.item} mediaType={list.mediaType} />
        </div>
      ))}
    </MediaRow>
  );
}

function WatchlistRow() {
  const library = useLibrary();
  const items = useMemo(
    () =>
      Object.values(library)
        .filter((i) => i.status === "watchlist")
        .sort((a, b) => b.addedAt - a.addedAt)
        .slice(0, 20)
        .map(toSummary),
    [library],
  );
  if (!items.length) return null;
  return (
    <MediaRow
      title={<><Bookmark size={22} className="icon-accent" /> Na sua lista</>}
      items={items}
      mediaType="movie"
      showType
      seeAllHref="/library"
    />
  );
}

function GenreChips({ genres }: { genres?: { id: number; name: string }[] }) {
  if (!genres?.length) return null;
  return (
    <section className="row">
      <header className="row__header">
        <h2 className="row__title">Explorar por gênero</h2>
      </header>
      <div className="genre-cloud">
        {genres.map((g) => (
          <Link key={g.id} to={`/movies?genres=${g.id}`} className="genre-tile">
            {g.name}
          </Link>
        ))}
      </div>
    </section>
  );
}

