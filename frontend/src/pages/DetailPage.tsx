import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Play } from "lucide-react";
import { isNotFound } from "../api/client";
import { collectionQuery, detailsQuery } from "../api/queries";
import { Comments } from "../components/Comments";
import { HScroller } from "../components/HScroller";
import { Img } from "../components/Img";
import { LibraryButtons } from "../components/LibraryButtons";
import { MediaCard } from "../components/MediaCard";
import { MediaRow } from "../components/MediaRow";
import { PersonCard } from "../components/PersonCard";
import { ScoreRing } from "../components/Score";
import { Seasons } from "../components/Seasons";
import { ShareButton } from "../components/ShareButton";
import { ErrorState, NotFoundState } from "../components/States";
import { Videos } from "../components/Videos";
import { WatchProviders } from "../components/WatchProviders";
import { useTrailer } from "../context/TrailerContext";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import {
  daysUntil,
  formatDate,
  formatMoney,
  formatRuntime,
  jobLabel,
  languageName,
  pickTrailer,
  plural,
  statusLabel,
  yearOf,
} from "../lib/format";
import { backdropSrcSet, backdropUrl, logoUrl, posterSrcSet, posterUrl, PLACEHOLDER_POSTER } from "../lib/images";
import type { CrewMember, MediaType, MovieDetails, TVDetails } from "../types/tmdb";

type Details = MovieDetails | TVDetails;

function isMovie(d: Details): d is MovieDetails {
  return "title" in d;
}

export function DetailPage({ media }: { media: MediaType }) {
  const { id = "" } = useParams();
  const query = useQuery(detailsQuery(media, id));

  const title = query.data ? (isMovie(query.data) ? query.data.title : query.data.name) : undefined;
  useDocumentTitle(title);

  if (query.isPending) return <DetailSkeleton />;
  if (query.error) {
    if (isNotFound(query.error)) return <NotFoundState what={media === "movie" ? "página de filme" : "página de série"} />;
    return (
      <div className="container page">
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      </div>
    );
  }

  return <DetailView key={id} data={query.data} media={media} />;
}

function DetailView({ data, media }: { data: Details; media: MediaType }) {
  const trailer = useTrailer();
  const movie = isMovie(data) ? data : null;
  const tv = !isMovie(data) ? data : null;

  const title = movie?.title ?? tv!.name;
  const originalTitle = movie?.original_title ?? tv!.original_name;
  const date = movie?.release_date ?? tv!.first_air_date;
  const year = yearOf(date);
  const runtime = movie?.runtime ?? tv?.episode_run_time?.[0];
  const video = pickTrailer(data.videos?.results);
  const crew = groupCrew(data.credits.crew, media);
  const daysToRelease = daysUntil(date);

  return (
    <article className="detail">
      <div className="detail__backdrop" aria-hidden>
        {data.backdrop_path && (
          <img src={backdropUrl(data.backdrop_path)} srcSet={backdropSrcSet(data.backdrop_path)} sizes="100vw" alt="" fetchPriority="high" />
        )}
      </div>

      <header className="detail__hero container">
        <div className="detail__poster">
          <Img
            src={posterUrl(data.poster_path, "w500")}
            srcSet={posterSrcSet(data.poster_path)}
            sizes="(max-width: 768px) 40vw, 300px"
            fallback={PLACEHOLDER_POSTER}
            alt={`Pôster de ${title}`}
            loading="eager"
            fetchPriority="high"
          />
        </div>

        <div className="detail__info">
          <h1 className="detail__title">
            {title} {year && <span className="detail__year">({year})</span>}
          </h1>
          {originalTitle && originalTitle !== title && <p className="detail__original">{originalTitle}</p>}

          <div className="detail__meta">
            {data.certification && <span className={`cert cert--${certTone(data.certification)}`}>{data.certification}</span>}
            {date && <span>{formatDate(date)}</span>}
            {runtime ? <span>{formatRuntime(runtime)}</span> : null}
            {tv && <span>{plural(tv.number_of_seasons, "temporada", "temporadas")}</span>}
            {daysToRelease !== null && daysToRelease > 0 && (
              <span className="tag tag--accent">Estreia em {plural(daysToRelease, "dia", "dias")}</span>
            )}
          </div>

          {data.genres.length > 0 && (
            <div className="chips detail__genres">
              {data.genres.map((g) => (
                <Link key={g.id} to={`/${media === "movie" ? "movies" : "tv"}?genres=${g.id}`} className="chip chip--sm">
                  {g.name}
                </Link>
              ))}
            </div>
          )}

          <div className="detail__score-row">
            <ScoreRing value={data.vote_average} votes={data.vote_count} />
            <div className="detail__score-label">
              <strong>Avaliação</strong>
              <span>{data.vote_count ? `${data.vote_count.toLocaleString("pt-BR")} votos no TMDB` : "Sem votos ainda"}</span>
            </div>
          </div>

          {data.tagline && <p className="detail__tagline">“{data.tagline}”</p>}

          <div className="detail__actions">
            {video && (
              <button type="button" className="btn btn--primary btn--lg" onClick={() => trailer.open(video.key, title)}>
                <Play size={20} fill="currentColor" /> Trailer
              </button>
            )}
            <LibraryButtons
              withRating
              input={{
                id: data.id,
                mediaType: media,
                title,
                posterPath: data.poster_path,
                backdropPath: data.backdrop_path,
                voteAverage: data.vote_average,
                year,
                genreIds: data.genres.map((g) => g.id),
                runtime: runtime ?? null,
              }}
            />
            <ShareButton title={title} text={data.overview?.slice(0, 140)} />
          </div>

          <Overview text={data.overview} />

          {crew.length > 0 && (
            <dl className="detail__crew">
              {crew.map((c) => (
                <div key={c.job}>
                  <dt>{jobLabel(c.job)}</dt>
                  <dd>
                    {c.people.map((p, i) => (
                      <span key={p.id}>
                        {i > 0 && ", "}
                        <Link to={`/person/${p.id}`}>{p.name}</Link>
                      </span>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </div>
      </header>

      <div className="detail__body container">
        <div className="detail__main">
          {data.credits.cast.length > 0 && (
            <MediaRow title="Elenco" mediaType={media}>
              {data.credits.cast.map((c) => (
                <PersonCard
                  key={c.id}
                  id={c.id}
                  name={c.name}
                  profilePath={c.profile_path}
                  subtitle={[c.character, c.episode_count ? plural(c.episode_count, "ep.", "eps.") : ""].filter(Boolean).join(" · ")}
                />
              ))}
            </MediaRow>
          )}

          {tv && <Seasons seriesId={tv.id} seasons={tv.seasons ?? []} />}
          {movie?.belongs_to_collection && <CollectionBlock id={movie.belongs_to_collection.id} currentId={movie.id} />}
          <Videos videos={data.videos?.results ?? []} title={title} />
          <Comments media={media} id={data.id} title={title} />
        </div>

        <aside className="detail__aside">
          <WatchProviders data={data.watch_providers} />
          <Facts data={data} />
          {data.keywords.length > 0 && (
            <section className="panel">
              <h2 className="panel__title">Palavras-chave</h2>
              <div className="chips">
                {data.keywords.map((k) => (
                  <span key={k.id} className="chip chip--sm chip--static">
                    {k.name}
                  </span>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>

      <div className="container">
        <MediaRow title="Você também pode gostar" items={data.recommendations.results} mediaType={media} />
      </div>
    </article>
  );
}

function Overview({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  if (!text) return <p className="detail__overview is-muted">Sinopse ainda não disponível em português.</p>;
  const long = text.length > 420;
  return (
    <div className="detail__overview-wrap">
      <h2 className="sr-only">Sinopse</h2>
      <p className={`detail__overview ${long && !expanded ? "is-clamped" : ""}`}>{text}</p>
      {long && (
        <button type="button" className="link-btn" onClick={() => setExpanded((v) => !v)}>
          {expanded ? "Mostrar menos" : "Ler mais"}
        </button>
      )}
    </div>
  );
}

function Facts({ data }: { data: Details }) {
  const movie = isMovie(data) ? data : null;
  const tv = !isMovie(data) ? data : null;
  const facts: [string, React.ReactNode][] = [];

  if (data.status) facts.push(["Situação", statusLabel(data.status)]);
  if (data.original_language) facts.push(["Idioma original", languageName(data.original_language)]);
  if (movie?.budget) facts.push(["Orçamento", formatMoney(movie.budget)]);
  if (movie?.revenue) facts.push(["Bilheteria", formatMoney(movie.revenue)]);
  if (tv) {
    facts.push(["Episódios", tv.number_of_episodes?.toLocaleString("pt-BR")]);
    if (tv.next_episode_to_air?.air_date) {
      const ep = tv.next_episode_to_air;
      facts.push(["Próximo episódio", `${formatDate(ep.air_date, "short")} · T${ep.season_number}E${ep.episode_number}`]);
    } else if (tv.last_air_date) {
      facts.push(["Último episódio", formatDate(tv.last_air_date, "short")]);
    }
  }

  const networks = tv?.networks ?? [];

  return (
    <section className="panel">
      <h2 className="panel__title">Informações</h2>
      <dl className="facts">
        {facts.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {networks.length > 0 && (
        <div className="facts__logos">
          {networks.map((n) =>
            n.logo_path ? (
              <img key={n.id} src={logoUrl(n.logo_path, "w154")} alt={n.name} title={n.name} loading="lazy" />
            ) : (
              <span key={n.id}>{n.name}</span>
            ),
          )}
        </div>
      )}
      <div className="facts__links">
        {data.homepage && (
          <a href={data.homepage} target="_blank" rel="noopener noreferrer" className="panel__link">
            Site oficial <ExternalLink size={14} />
          </a>
        )}
        {movie?.imdb_id && (
          <a href={`https://www.imdb.com/title/${movie.imdb_id}/`} target="_blank" rel="noopener noreferrer" className="panel__link">
            IMDb <ExternalLink size={14} />
          </a>
        )}
      </div>
    </section>
  );
}

function CollectionBlock({ id, currentId }: { id: number; currentId: number }) {
  const { data } = useQuery(collectionQuery(id));
  if (!data || data.parts.length < 2) return null;
  const parts = [...data.parts].sort((a, b) => (a.release_date || "9999").localeCompare(b.release_date || "9999"));

  return (
    <section className="collection">
      {data.backdrop_path && <img className="collection__bg" src={backdropUrl(data.backdrop_path, "w780")} alt="" loading="lazy" aria-hidden />}
      <div className="collection__content">
        <p className="collection__eyebrow">Faz parte de</p>
        <h2 className="collection__title">{data.name}</h2>
        <p className="collection__meta">{plural(parts.length, "filme", "filmes")}</p>
      </div>
      <HScroller className="collection__parts" arrowTop="calc(140px * 0.75 + 8px)" label={`Filmes de ${data.name}`}>
        {parts.map((p, i) => (
          <div key={p.id} className={`collection__part ${p.id === currentId ? "is-current" : ""}`}>
            <span className="collection__index">{i + 1}</span>
            <MediaCard item={p} mediaType="movie" />
          </div>
        ))}
      </HScroller>
    </section>
  );
}

/** Agrupa a equipe por função: "Direção: A, B". */
function groupCrew(crew: CrewMember[], media: MediaType) {
  const order = media === "tv" ? ["Creator", "Director"] : ["Director", "Screenplay", "Writer", "Novel", "Story"];
  const groups = new Map<string, CrewMember[]>();
  for (const c of crew) {
    if (!order.includes(c.job)) continue;
    // Roteiro (Screenplay/Writer) num grupo só
    const job = c.job === "Writer" ? "Screenplay" : c.job;
    const list = groups.get(job) ?? [];
    if (!list.some((p) => p.id === c.id)) list.push(c);
    groups.set(job, list);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => order.indexOf(a) - order.indexOf(b))
    .map(([job, people]) => ({ job, people: people.slice(0, 4) }))
    .slice(0, 4);
}

function certTone(cert: string) {
  if (cert === "L" || cert === "Livre") return "free";
  const n = parseInt(cert, 10);
  if (Number.isNaN(n)) return "neutral";
  if (n >= 18) return "18";
  if (n >= 16) return "16";
  if (n >= 14) return "14";
  if (n >= 12) return "12";
  return "10";
}

function DetailSkeleton() {
  return (
    <div className="detail detail--skeleton" aria-busy="true" aria-label="Carregando">
      <header className="detail__hero container">
        <div className="detail__poster skeleton" />
        <div className="detail__info">
          <div className="skeleton skeleton--title" />
          <div className="skeleton skeleton--text" style={{ width: "40%" }} />
          <div className="skeleton skeleton--text" style={{ width: "30%" }} />
          <div className="skeleton skeleton--block" />
        </div>
      </header>
    </div>
  );
}
