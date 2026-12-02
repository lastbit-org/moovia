import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Calendar, Clock, Star } from "lucide-react";
import { seasonQuery } from "../api/queries";
import { daysUntil, formatDate, formatRuntime, plural, yearOf } from "../lib/format";
import { posterUrl, stillUrl, PLACEHOLDER_POSTER } from "../lib/images";
import type { SeasonSummary } from "../types/tmdb";
import { HScroller } from "./HScroller";
import { Img } from "./Img";
import { ErrorState, Spinner } from "./States";

/** Seletor de temporadas + lista de episódios (carregada sob demanda). */
export function Seasons({ seriesId, seasons }: { seriesId: number; seasons: SeasonSummary[] }) {
  const sorted = [...seasons]
    .filter((s) => s.episode_count > 0)
    // Especiais (temporada 0) vão para o fim
    .sort((a, b) => (a.season_number || 999) - (b.season_number || 999));
  const [selected, setSelected] = useState(() => sorted.find((s) => s.season_number > 0)?.season_number ?? sorted[0]?.season_number);

  if (!sorted.length || selected === undefined) return null;
  const summary = sorted.find((s) => s.season_number === selected)!;

  return (
    <section className="section seasons">
      <header className="section__header">
        <h2 className="section__title">Temporadas</h2>
      </header>
      <HScroller className="seasons__tabs" size="sm" role="tablist" label="Temporadas">
        {sorted.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={s.season_number === selected}
            className={`chip ${s.season_number === selected ? "is-active" : ""}`}
            onClick={() => setSelected(s.season_number)}
          >
            {s.season_number === 0 ? "Especiais" : `T${s.season_number}`}
          </button>
        ))}
      </HScroller>

      <div className="seasons__summary">
        <Img src={posterUrl(summary.poster_path, "w185")} fallback={PLACEHOLDER_POSTER} alt="" className="seasons__poster" />
        <div>
          <h3>{summary.name}</h3>
          <p className="seasons__meta">
            {yearOf(summary.air_date) && <span>{yearOf(summary.air_date)}</span>}
            <span>{plural(summary.episode_count, "episódio", "episódios")}</span>
            {!!summary.vote_average && (
              <span className="seasons__score">
                <Star size={13} fill="currentColor" strokeWidth={0} /> {summary.vote_average.toFixed(1)}
              </span>
            )}
          </p>
          {summary.overview && <p className="seasons__overview">{summary.overview}</p>}
        </div>
      </div>

      <EpisodeList seriesId={seriesId} season={selected} />
    </section>
  );
}

function EpisodeList({ seriesId, season }: { seriesId: number; season: number }) {
  const { data, isPending, error, refetch } = useQuery(seasonQuery(seriesId, season));

  if (isPending) return <Spinner label="Carregando episódios" />;
  if (error) return <ErrorState error={error} onRetry={() => refetch()} compact />;

  return (
    <ol className="episodes">
      {data.episodes.map((ep) => {
        const upcoming = ep.air_date ? (daysUntil(ep.air_date) ?? 0) > 0 : true;
        return (
          <li key={ep.id} className={`episode ${upcoming ? "is-upcoming" : ""}`}>
            <div className="episode__still">
              {ep.still_path ? <Img src={stillUrl(ep.still_path)} alt="" /> : <span className="episode__still-empty" />}
              <span className="episode__num">{ep.episode_number}</span>
            </div>
            <div className="episode__body">
              <h4 className="episode__title">{ep.name}</h4>
              <p className="episode__meta">
                {ep.air_date && (
                  <span>
                    <Calendar size={12} /> {formatDate(ep.air_date, "short")}
                  </span>
                )}
                {!!ep.runtime && (
                  <span>
                    <Clock size={12} /> {formatRuntime(ep.runtime)}
                  </span>
                )}
                {ep.vote_count > 0 && (
                  <span className="episode__score">
                    <Star size={12} fill="currentColor" strokeWidth={0} /> {ep.vote_average.toFixed(1)}
                  </span>
                )}
                {upcoming && <span className="tag">Em breve</span>}
              </p>
              {ep.overview && <p className="episode__overview">{ep.overview}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
