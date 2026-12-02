import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Info, Play } from "lucide-react";
import { detailsQuery } from "../api/queries";
import { useTrailer } from "../context/TrailerContext";
import { dateOf, detailPath, mediaTypeOf, pickTrailer, titleOf, yearOf } from "../lib/format";
import { backdropSrcSet, backdropUrl } from "../lib/images";
import type { MediaSummary } from "../types/tmdb";
import { LibraryButtons } from "./LibraryButtons";
import { ScoreBadge } from "./Score";

const INTERVAL = 8000;

export function Hero({ items, genreNames }: { items: MediaSummary[]; genreNames: Map<number, string> }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [visited, setVisited] = useState<Set<number>>(() => new Set([0, 1]));
  const touchX = useRef<number | null>(null);
  const reduceMotion = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  const go = (i: number) => {
    const next = (i + items.length) % items.length;
    setIndex(next);
    setVisited((v) => new Set(v).add(next).add((next + 1) % items.length));
  };

  // Autoplay: pausa com mouse/foco, aba oculta ou movimento reduzido
  useEffect(() => {
    if (paused || reduceMotion || items.length < 2) return;
    const id = window.setTimeout(() => {
      if (!document.hidden) go(index + 1);
    }, INTERVAL);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, paused, reduceMotion, items.length]);

  const current = items[index];
  if (!current) return null;

  return (
    <section
      className="hero"
      aria-roledescription="carrossel"
      aria-label="Destaques"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 50) go(index + (dx < 0 ? 1 : -1));
        touchX.current = null;
      }}
    >
      <div className="hero__backdrops" aria-hidden>
        {items.map((item, i) => (
          <div key={item.id} className={`hero__backdrop ${i === index ? "is-active" : ""}`}>
            {visited.has(i) && item.backdrop_path && (
              <img
                src={backdropUrl(item.backdrop_path)}
                srcSet={backdropSrcSet(item.backdrop_path)}
                sizes="100vw"
                alt=""
                fetchPriority={i === 0 ? "high" : "low"}
                decoding="async"
              />
            )}
          </div>
        ))}
      </div>

      <HeroSlide key={`${current.media_type}-${current.id}`} item={current} genreNames={genreNames} />

      {items.length > 1 && (
        <div className="hero__dots" role="tablist" aria-label="Escolher destaque">
          {items.map((item, i) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`${i + 1}: ${titleOf(item)}`}
              className={`hero__dot ${i === index ? "is-active" : ""} ${paused ? "is-paused" : ""}`}
              onClick={() => go(i)}
            >
              {i === index && <span className="hero__dot-fill" style={{ animationDuration: `${INTERVAL}ms` }} />}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

function HeroSlide({ item, genreNames }: { item: MediaSummary; genreNames: Map<number, string> }) {
  const media = mediaTypeOf(item, "movie");
  const title = titleOf(item);
  const year = yearOf(dateOf(item));
  const trailer = useTrailer();

  // Carrega os detalhes do destaque atual em segundo plano: o botão de trailer
  // aparece quando houver um, e a página de detalhe abre instantaneamente.
  const { data } = useQuery(detailsQuery(media, item.id));
  const video = data ? pickTrailer(data.videos?.results) : undefined;

  const genres = (item.genre_ids ?? [])
    .map((g) => genreNames.get(g))
    .filter(Boolean)
    .slice(0, 3);

  return (
    <div className="hero__content container">
      <p className="hero__eyebrow">
        <span className="hero__pill">{media === "movie" ? "Filme" : "Série"}</span>
        Em alta hoje
      </p>
      <h1 className="hero__title">{title}</h1>
      <div className="hero__meta">
        <ScoreBadge value={item.vote_average} />
        {year && <span>{year}</span>}
        {genres.map((g) => (
          <span key={g}>{g}</span>
        ))}
      </div>
      {item.overview && <p className="hero__overview">{item.overview}</p>}
      <div className="hero__actions">
        <Link to={detailPath(media, item.id)} className="btn btn--primary btn--lg">
          <Info size={20} /> Ver detalhes
        </Link>
        {video && (
          <button type="button" className="btn btn--glass btn--lg" onClick={() => trailer.open(video.key, title)}>
            <Play size={20} fill="currentColor" /> Trailer
          </button>
        )}
        <LibraryButtons
          input={{
            id: item.id,
            mediaType: media,
            title,
            posterPath: item.poster_path,
            backdropPath: item.backdrop_path,
            voteAverage: item.vote_average,
            year,
            genreIds: item.genre_ids,
          }}
        />
      </div>
    </div>
  );
}

export function HeroSkeleton() {
  return (
    <section className="hero hero--skeleton" aria-hidden>
      <div className="hero__content container">
        <div className="skeleton skeleton--title" />
        <div className="skeleton skeleton--text" style={{ width: "40%" }} />
        <div className="skeleton skeleton--text" style={{ width: "60%" }} />
        <div className="skeleton skeleton--text" style={{ width: "55%" }} />
      </div>
    </section>
  );
}
