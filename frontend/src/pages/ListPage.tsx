import { memo, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, BookmarkCheck, Check, Eye, LayoutGrid, List, Search, Shuffle } from "lucide-react";
import { genresQuery, prefetchDetails } from "../api/queries";
import { Img } from "../components/Img";
import { MediaCard } from "../components/MediaCard";
import { ScoreBadge } from "../components/Score";
import { ShareButton } from "../components/ShareButton";
import { EmptyState, ErrorState, NotFoundState, Spinner } from "../components/States";
import { useToast } from "../context/ToastContext";
import { getCuratedList } from "../data/lists";
import { useCuratedList, type RankedItem } from "../hooks/useCuratedList";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useLibraryActions } from "../hooks/useLibraryActions";
import { detailPath, formatRuntime, titleOf, yearOf } from "../lib/format";
import { backdropUrl, posterSrcSet, posterUrl, PLACEHOLDER_POSTER } from "../lib/images";
import { itemKey, useLibrary } from "../lib/library";
import type { MediaType } from "../types/tmdb";

type View = "ranking" | "grid";
type Show = "all" | "unwatched" | "watched";
type Sort = "rank" | "score" | "newest" | "oldest";

const SORTS: { value: Sort; label: string }[] = [
  { value: "rank", label: "Posição na lista" },
  { value: "score", label: "Nota TMDB" },
  { value: "newest", label: "Mais recentes" },
  { value: "oldest", label: "Mais antigos" },
];

export function ListPage() {
  const { slug = "" } = useParams();
  const list = getCuratedList(slug);
  useDocumentTitle(list?.title);

  if (!list) return <NotFoundState what="lista" />;
  return <ListView key={slug} slug={slug} />;
}

function ListView({ slug }: { slug: string }) {
  const list = getCuratedList(slug)!;
  const { items, progress, isPending, loadingMore, error, refetch } = useCuratedList(list);
  const library = useLibrary();
  const genres = useQuery(genresQuery(list.mediaType));
  const toast = useToast();
  const navigate = useNavigate();

  const [params, setParams] = useSearchParams();
  const view: View = params.get("view") === "grid" ? "grid" : "ranking";
  const [show, setShow] = useState<Show>("all");
  const [sort, setSort] = useState<Sort>("rank");
  const [filter, setFilter] = useState("");

  const genreNames = useMemo(() => new Map((genres.data ?? []).map((g) => [g.id, g.name])), [genres.data]);

  const visible = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const statusOf = (r: RankedItem) => library[itemKey(list.mediaType, r.item.id)]?.status;
    const filtered = items.filter((r) => {
      const status = statusOf(r);
      if (show === "watched" && status !== "watched") return false;
      if (show === "unwatched" && status === "watched") return false;
      if (!q) return true;
      return titleOf(r.item).toLowerCase().includes(q) || (r.originalTitle ?? "").toLowerCase().includes(q);
    });
    const date = (r: RankedItem) => r.item.release_date ?? r.item.first_air_date ?? "";
    const by: Record<Sort, (a: RankedItem, b: RankedItem) => number> = {
      rank: (a, b) => a.rank - b.rank,
      score: (a, b) => b.item.vote_average - a.item.vote_average,
      newest: (a, b) => date(b).localeCompare(date(a)),
      oldest: (a, b) => (date(a) || "9999").localeCompare(date(b) || "9999"),
    };
    return [...filtered].sort(by[sort]);
  }, [items, library, list.mediaType, show, filter, sort]);

  const setView = (v: View) => setParams(v === "grid" ? { view: v } : {}, { replace: true });

  const surprise = () => {
    const pool = items.filter((r) => library[itemKey(list.mediaType, r.item.id)]?.status !== "watched" && r.found);
    if (!pool.length) {
      toast.show({ message: "Você já viu todos os títulos desta lista!", tone: "success" });
      return;
    }
    const pick = pool[Math.floor(Math.random() * pool.length)];
    toast.show({ message: `Que tal o #${pick.rank}: “${titleOf(pick.item)}”?`, tone: "success" });
    navigate(detailPath(list.mediaType, pick.item.id));
  };

  const pct = progress.total ? (progress.watched / progress.total) * 100 : 0;
  const cover = items.find((r) => r.item.backdrop_path)?.item.backdrop_path;

  return (
    <div className="list-page">
      <header className="list-hero">
        <div className="list-hero__bg" aria-hidden>
          {cover && <img src={backdropUrl(cover, "w1280")} alt="" />}
        </div>
        <div className="container list-hero__inner">
          <Link to="/lists" className="list-hero__back">
            Listas
          </Link>
          <h1 className="list-hero__title">{list.title}</h1>
          <p className="list-hero__desc">{list.description}</p>

          <div className="list-hero__progress">
            <div className="list-progress list-progress--lg">
              <div className="list-progress__bar">
                <span style={{ width: `${pct}%` }} />
              </div>
            </div>
            <p className="list-hero__stats">
              <strong>
                Você viu {progress.watched} de {progress.total}
              </strong>
              {progress.watchlist > 0 && <span> · {progress.watchlist} na sua lista “Quero ver”</span>}
            </p>
          </div>

          <div className="list-hero__actions">
            <button type="button" className="btn btn--primary" onClick={surprise} disabled={isPending}>
              <Shuffle size={18} /> Sortear um que não vi
            </button>
            <ShareButton title={list.title} text={list.description} />
          </div>
        </div>
      </header>

      <div className="container">
        <div className="list-toolbar">
          <div className="segmented" role="tablist" aria-label="Mostrar">
            {(
              [
                ["all", "Todos"],
                ["unwatched", "Não vistos"],
                ["watched", "Vistos"],
              ] as const
            ).map(([v, label]) => (
              <button key={v} type="button" role="tab" aria-selected={show === v} className={show === v ? "is-active" : ""} onClick={() => setShow(v)}>
                {label}
              </button>
            ))}
          </div>
          <label className="input-inline">
            <Search size={16} aria-hidden />
            <input type="search" placeholder="Filtrar nesta lista" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filtrar nesta lista" />
          </label>
          <label className="select">
            <span className="sr-only">Ordenar</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <div className="segmented" role="tablist" aria-label="Visualização">
            <button type="button" role="tab" aria-selected={view === "ranking"} className={view === "ranking" ? "is-active" : ""} onClick={() => setView("ranking")} aria-label="Ranking" title="Ranking">
              <List size={16} />
            </button>
            <button type="button" role="tab" aria-selected={view === "grid"} className={view === "grid" ? "is-active" : ""} onClick={() => setView("grid")} aria-label="Grade" title="Grade">
              <LayoutGrid size={16} />
            </button>
          </div>
        </div>

        {error ? (
          <ErrorState error={error} onRetry={() => refetch()} />
        ) : isPending ? (
          <RankingSkeleton />
        ) : visible.length === 0 && !loadingMore ? (
          <EmptyState
            title={filter ? `Nada com “${filter}” nesta lista` : show === "watched" ? "Você ainda não viu nenhum desta lista" : "Você já viu todos!"}
            text={show === "watched" ? "Marque com o ícone de olho os títulos que já assistiu." : undefined}
          />
        ) : view === "grid" ? (
          <div className="grid">
            {visible.map((r) => (
              <div key={r.item.id} className="rank-card">
                <span className="rank-card__num" aria-label={`Posição ${r.rank}`}>
                  {r.rank}
                </span>
                <MediaCard item={r.item} mediaType={list.mediaType} />
              </div>
            ))}
          </div>
        ) : (
          <ol className="ranking">
            {visible.map((r) => (
              <RankRow key={r.item.id} entry={r} mediaType={list.mediaType} genreNames={genreNames} />
            ))}
          </ol>
        )}
        {loadingMore && !error && <Spinner label="Carregando o restante da lista" />}
      </div>
    </div>
  );
}

const RankRow = memo(function RankRow({
  entry,
  mediaType,
  genreNames,
}: {
  entry: RankedItem;
  mediaType: MediaType;
  genreNames: Map<number, string>;
}) {
  const { item, rank, originalTitle, found } = entry;
  const title = titleOf(item);
  const year = yearOf(item.release_date ?? item.first_air_date);
  const client = useQueryClient();
  const href = found ? detailPath(mediaType, item.id) : `/search?q=${encodeURIComponent(originalTitle ?? title)}`;
  const { status, toggleWatchlist, toggleWatched } = useLibraryActions({
    id: item.id,
    mediaType,
    title,
    posterPath: item.poster_path,
    backdropPath: item.backdrop_path,
    voteAverage: item.vote_average,
    year,
    genreIds: item.genre_ids,
    runtime: item.runtime ?? null,
  });
  const genres = (item.genre_ids ?? [])
    .map((g) => genreNames.get(g))
    .filter(Boolean)
    .slice(0, 3);

  return (
    <li className={`rank-row ${status ? `rank-row--${status}` : ""} ${rank <= 3 ? "rank-row--top" : ""}`}>
      <span className="rank-row__num" aria-label={`Posição ${rank}`}>
        {rank}
      </span>
      <Link to={href} className="rank-row__poster" tabIndex={-1} aria-hidden onPointerEnter={() => found && prefetchDetails(client, mediaType, item.id)}>
        <Img src={posterUrl(item.poster_path, "w185")} srcSet={posterSrcSet(item.poster_path)} sizes="80px" fallback={PLACEHOLDER_POSTER} alt="" />
      </Link>
      <div className="rank-row__body">
        <Link to={href} className="rank-row__title" onPointerEnter={() => found && prefetchDetails(client, mediaType, item.id)}>
          {title}
        </Link>
        {originalTitle && originalTitle !== title && <p className="rank-row__original">{originalTitle}</p>}
        <p className="rank-row__meta">
          <ScoreBadge value={item.vote_average} />
          {year && <span>{year}</span>}
          {!!item.runtime && <span>{formatRuntime(item.runtime)}</span>}
          {genres.map((g) => (
            <span key={g}>{g}</span>
          ))}
        </p>
        {item.overview && <p className="rank-row__overview">{item.overview}</p>}
      </div>
      <div className="rank-row__actions">
        <button
          type="button"
          className={`rank-row__btn ${status === "watchlist" ? "is-active" : ""}`}
          onClick={toggleWatchlist}
          aria-pressed={status === "watchlist"}
          title={status === "watchlist" ? "Remover de Quero ver" : "Quero ver"}
        >
          {status === "watchlist" ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
          <span>{status === "watchlist" ? "Na lista" : "Quero ver"}</span>
        </button>
        <button
          type="button"
          className={`rank-row__btn ${status === "watched" ? "is-active is-watched" : ""}`}
          onClick={toggleWatched}
          aria-pressed={status === "watched"}
          title={status === "watched" ? "Remover de Já vi" : "Já vi"}
        >
          {status === "watched" ? <Check size={18} strokeWidth={3} /> : <Eye size={18} />}
          <span>{status === "watched" ? "Visto" : "Já vi"}</span>
        </button>
      </div>
    </li>
  );
});

function RankingSkeleton() {
  return (
    <ol className="ranking" aria-busy="true" aria-label="Carregando lista">
      {Array.from({ length: 8 }, (_, i) => (
        <li key={i} className="rank-row">
          <span className="rank-row__num">{i + 1}</span>
          <div className="rank-row__poster skeleton" />
          <div className="rank-row__body">
            <div className="skeleton skeleton--text" style={{ width: "40%", height: 16 }} />
            <div className="skeleton skeleton--text" style={{ width: "25%" }} />
            <div className="skeleton skeleton--text" style={{ width: "80%" }} />
          </div>
        </li>
      ))}
    </ol>
  );
}
