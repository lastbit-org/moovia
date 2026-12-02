import { memo, useRef } from "react";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Bookmark, BookmarkCheck, Check, Eye } from "lucide-react";
import { prefetchDetails } from "../api/queries";
import { dateOf, detailPath, mediaTypeOf, titleOf, yearOf } from "../lib/format";
import { posterSrcSet, posterUrl, PLACEHOLDER_POSTER } from "../lib/images";
import { useLibraryActions } from "../hooks/useLibraryActions";
import type { MediaSummary, MediaType } from "../types/tmdb";
import { Img } from "./Img";
import { ScoreBadge } from "./Score";

interface MediaCardProps {
  item: MediaSummary;
  /** Tipo usado quando o item não traz media_type (listas de um só tipo). */
  mediaType: MediaType;
  showType?: boolean;
  /** Texto secundário customizado (ex.: personagem na filmografia). */
  subtitle?: string;
  priority?: boolean;
}

const SIZES = "(max-width: 640px) 42vw, (max-width: 1024px) 24vw, 200px";

function usePrefetchOnHover(media: MediaType, id: number) {
  const client = useQueryClient();
  const timer = useRef<number | undefined>(undefined);
  return {
    onPointerEnter: () => {
      timer.current = window.setTimeout(() => prefetchDetails(client, media, id), 120);
    },
    onPointerLeave: () => window.clearTimeout(timer.current),
    onFocus: () => prefetchDetails(client, media, id),
  };
}

export const MediaCard = memo(function MediaCard({ item, mediaType, showType, subtitle, priority }: MediaCardProps) {
  const media = mediaTypeOf(item, mediaType);
  const title = titleOf(item);
  const year = yearOf(dateOf(item));
  const prefetch = usePrefetchOnHover(media, item.id);

  const { status, toggleWatchlist, toggleWatched } = useLibraryActions({
    id: item.id,
    mediaType: media,
    title,
    posterPath: item.poster_path,
    backdropPath: item.backdrop_path,
    voteAverage: item.vote_average ?? 0,
    year,
    genreIds: item.genre_ids,
  });

  const stop = (fn: () => void) => (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    fn();
  };

  return (
    <article className={`card ${status ? `card--${status}` : ""}`}>
      <Link to={detailPath(media, item.id)} className="card__link" {...prefetch}>
        <div className="card__poster">
          <Img
            src={posterUrl(item.poster_path)}
            srcSet={posterSrcSet(item.poster_path)}
            sizes={SIZES}
            fallback={PLACEHOLDER_POSTER}
            alt=""
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : undefined}
          />
          <ScoreBadge value={item.vote_average} className="card__score" />
          {status && (
            <span className={`card__status card__status--${status}`}>
              {status === "watched" ? <Check size={12} strokeWidth={3} /> : <Bookmark size={12} fill="currentColor" />}
              {status === "watched" ? "Já vi" : "Quero ver"}
            </span>
          )}
        </div>
        <div className="card__body">
          <h3 className="card__title" title={title}>
            {title}
          </h3>
          <p className="card__meta">
            {subtitle ?? (
              <>
                {year || "Em breve"}
                {showType && <span className="card__type">{media === "movie" ? "Filme" : "Série"}</span>}
              </>
            )}
          </p>
        </div>
      </Link>
      <div className="card__actions">
        <button
          type="button"
          className={`card__action ${status === "watchlist" ? "is-active" : ""}`}
          onClick={stop(toggleWatchlist)}
          aria-pressed={status === "watchlist"}
          aria-label={status === "watchlist" ? `Remover ${title} de Quero ver` : `Adicionar ${title} a Quero ver`}
          title={status === "watchlist" ? "Remover de Quero ver" : "Quero ver"}
        >
          {status === "watchlist" ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
        </button>
        <button
          type="button"
          className={`card__action ${status === "watched" ? "is-active" : ""}`}
          onClick={stop(toggleWatched)}
          aria-pressed={status === "watched"}
          aria-label={status === "watched" ? `Remover ${title} de Já vi` : `Marcar ${title} como visto`}
          title={status === "watched" ? "Remover de Já vi" : "Já vi"}
        >
          {status === "watched" ? <Check size={18} strokeWidth={3} /> : <Eye size={18} />}
        </button>
      </div>
    </article>
  );
});

export function CardSkeleton() {
  return (
    <div className="card card--skeleton" aria-hidden>
      <div className="card__poster skeleton" />
      <div className="card__body">
        <div className="skeleton skeleton--text" />
        <div className="skeleton skeleton--text skeleton--short" />
      </div>
    </div>
  );
}
