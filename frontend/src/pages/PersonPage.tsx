import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Cake, ExternalLink, MapPin } from "lucide-react";
import { isNotFound } from "../api/client";
import { personQuery } from "../api/queries";
import { Img } from "../components/Img";
import { MediaCard } from "../components/MediaCard";
import { MediaRow } from "../components/MediaRow";
import { ScoreBadge } from "../components/Score";
import { ErrorState, NotFoundState } from "../components/States";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { ageFrom, departmentLabel, detailPath, formatDate, jobLabel, plural, yearOf } from "../lib/format";
import { profileUrl, PLACEHOLDER_PROFILE } from "../lib/images";
import type { MediaSummary, PersonCredit, PersonDetails } from "../types/tmdb";

export function PersonPage() {
  const { id = "" } = useParams();
  const query = useQuery(personQuery(id));
  useDocumentTitle(query.data?.name);

  if (query.isPending) {
    return (
      <div className="container page person" aria-busy="true">
        <div className="person__header">
          <div className="person__photo skeleton" />
          <div className="person__info">
            <div className="skeleton skeleton--title" />
            <div className="skeleton skeleton--block" />
          </div>
        </div>
      </div>
    );
  }
  if (query.error) {
    if (isNotFound(query.error)) return <NotFoundState what="página de pessoa" />;
    return (
      <div className="container page">
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      </div>
    );
  }
  return <PersonView key={id} person={query.data} />;
}

interface Credit extends PersonCredit {
  roles: string[];
}

/** Junta créditos repetidos do mesmo título (ex.: diretor e roteirista). */
function mergeCredits(credits: PersonCredit[], kind: "cast" | "crew"): Credit[] {
  const map = new Map<string, Credit>();
  for (const c of credits) {
    const key = `${c.media_type}-${c.id}`;
    const role = kind === "cast" ? c.character || "" : jobLabel(c.job);
    const existing = map.get(key);
    if (existing) {
      if (role && !existing.roles.includes(role)) existing.roles.push(role);
    } else {
      map.set(key, { ...c, roles: role ? [role] : [] });
    }
  }
  return [...map.values()];
}

// Programas de entrevista/premiação poluem a filmografia de atores
const TALK_SHOW_GENRES = new Set([10767, 10763]);

function PersonView({ person }: { person: PersonDetails }) {
  const [bioOpen, setBioOpen] = useState(false);

  const { cast, crew, departments, knownFor } = useMemo(() => {
    const cast = mergeCredits(person.credits.cast, "cast").filter(
      (c) => !(c.genre_ids ?? []).some((g) => TALK_SHOW_GENRES.has(g)) && !/^(self|himself|herself|ele mesmo|ela mesma)/i.test(c.character ?? ""),
    );
    const crewByDept = new Map<string, PersonCredit[]>();
    for (const c of person.credits.crew) {
      const dept = c.department ?? "Crew";
      crewByDept.set(dept, [...(crewByDept.get(dept) ?? []), c]);
    }
    const crew = new Map([...crewByDept].map(([d, list]) => [d, mergeCredits(list, "crew")]));

    // "Conhecido por": os mais votados do departamento principal
    const main = person.known_for_department === "Acting" ? cast : (crew.get(person.known_for_department ?? "") ?? cast);
    const knownFor = [...main]
      .filter((c) => c.poster_path)
      .sort((a, b) => b.vote_count - a.vote_count)
      .slice(0, 16);

    const departments = [
      ...(cast.length ? [{ key: "Acting", count: cast.length }] : []),
      ...[...crew].map(([key, list]) => ({ key, count: list.length })).sort((a, b) => b.count - a.count),
    ];
    // Departamento principal primeiro
    departments.sort((a, b) => Number(b.key === person.known_for_department) - Number(a.key === person.known_for_department));
    return { cast, crew, departments, knownFor };
  }, [person]);

  const [dept, setDept] = useState(departments[0]?.key ?? "Acting");
  const [mediaFilter, setMediaFilter] = useState<"all" | "movie" | "tv">("all");

  const credits = (dept === "Acting" ? cast : (crew.get(dept) ?? []))
    .filter((c) => mediaFilter === "all" || c.media_type === mediaFilter)
    .sort((a, b) => (b.release_date || "9999").localeCompare(a.release_date || "9999"));

  const age = person.birthday ? ageFrom(person.birthday, person.deathday) : null;
  const bioLong = person.biography.length > 600;
  const ext = person.external_ids ?? {};
  const links = [
    ext.imdb_id && { href: `https://www.imdb.com/name/${ext.imdb_id}/`, label: "IMDb" },
    ext.instagram_id && { href: `https://instagram.com/${ext.instagram_id}`, label: "Instagram" },
    ext.twitter_id && { href: `https://x.com/${ext.twitter_id}`, label: "X" },
    ext.tiktok_id && { href: `https://www.tiktok.com/@${ext.tiktok_id}`, label: "TikTok" },
  ].filter(Boolean) as { href: string; label: string }[];

  return (
    <div className="container page person">
      <header className="person__header">
        <div className="person__photo">
          <Img src={profileUrl(person.profile_path, "h632")} fallback={PLACEHOLDER_PROFILE} alt={person.name} loading="eager" />
        </div>
        <div className="person__info">
          <p className="person__dept">{departmentLabel(person.known_for_department)}</p>
          <h1 className="person__name">{person.name}</h1>
          <ul className="person__facts">
            {person.birthday && (
              <li>
                <Cake size={16} />
                {formatDate(person.birthday)}
                {age !== null && !person.deathday && ` (${age} anos)`}
                {person.deathday && ` – ${formatDate(person.deathday)} (${age} anos)`}
              </li>
            )}
            {person.place_of_birth && (
              <li>
                <MapPin size={16} />
                {person.place_of_birth}
              </li>
            )}
            <li>{plural(cast.length + [...crew.values()].reduce((n, l) => n + l.length, 0), "crédito", "créditos")}</li>
          </ul>

          {person.biography ? (
            <div className="person__bio">
              <p className={bioLong && !bioOpen ? "is-clamped" : ""}>{person.biography}</p>
              {bioLong && (
                <button type="button" className="link-btn" onClick={() => setBioOpen((v) => !v)}>
                  {bioOpen ? "Mostrar menos" : "Ler biografia completa"}
                </button>
              )}
              {person.biography_language === "en" && <p className="person__bio-note">Biografia disponível apenas em inglês.</p>}
            </div>
          ) : (
            <p className="is-muted">Ainda não há biografia para {person.name}.</p>
          )}

          {links.length > 0 && (
            <div className="person__links">
              {links.map((l) => (
                <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer" className="chip chip--sm">
                  {l.label} <ExternalLink size={12} />
                </a>
              ))}
            </div>
          )}
        </div>
      </header>

      {knownFor.length > 0 && (
        <MediaRow title="Conhecido(a) por" mediaType="movie">
          {knownFor.map((c) => (
            <MediaCard key={`${c.media_type}-${c.id}`} item={creditToSummary(c)} mediaType={c.media_type} subtitle={c.roles[0] || yearOf(c.release_date)} />
          ))}
        </MediaRow>
      )}

      {departments.length > 0 && (
        <section className="section">
          <header className="section__header section__header--wrap">
            <h2 className="section__title">Filmografia</h2>
            <div className="filmography__filters">
              {departments.length > 1 && (
                <div className="segmented segmented--scroll" role="tablist" aria-label="Função">
                  {departments.map((d) => (
                    <button key={d.key} type="button" role="tab" aria-selected={dept === d.key} className={dept === d.key ? "is-active" : ""} onClick={() => setDept(d.key)}>
                      {departmentLabel(d.key)} <span className="segmented__count">{d.count}</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="segmented" role="tablist" aria-label="Tipo">
                {(["all", "movie", "tv"] as const).map((m) => (
                  <button key={m} type="button" role="tab" aria-selected={mediaFilter === m} className={mediaFilter === m ? "is-active" : ""} onClick={() => setMediaFilter(m)}>
                    {m === "all" ? "Tudo" : m === "movie" ? "Filmes" : "Séries"}
                  </button>
                ))}
              </div>
            </div>
          </header>

          {credits.length === 0 ? (
            <p className="is-muted">Nenhum crédito com esse filtro.</p>
          ) : (
            <ol className="filmography">
              {credits.map((c, i) => {
                const year = yearOf(c.release_date);
                const prevYear = i > 0 ? yearOf(credits[i - 1].release_date) : null;
                return (
                  <li key={`${c.media_type}-${c.id}`} className={`filmography__item ${year !== prevYear ? "is-new-year" : ""}`}>
                    <span className="filmography__year">{year !== prevYear ? year || "—" : ""}</span>
                    <span className="filmography__title-cell">
                      <Link to={detailPath(c.media_type, c.id)} className="filmography__title">
                        {c.title}
                      </Link>
                      {c.media_type === "tv" && <span className="tag">Série</span>}
                    </span>
                    <span className="filmography__role">
                      {c.roles.join(", ")}
                      {c.episode_count ? ` · ${plural(c.episode_count, "episódio", "episódios")}` : ""}
                    </span>
                    {/* Célula sempre presente: mantém as colunas alinhadas mesmo sem nota */}
                    <span className="filmography__score">
                      <ScoreBadge value={c.vote_count > 10 ? c.vote_average : 0} />
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      )}
    </div>
  );
}

function creditToSummary(c: PersonCredit): MediaSummary {
  return {
    id: c.id,
    media_type: c.media_type,
    title: c.title,
    poster_path: c.poster_path,
    backdrop_path: c.backdrop_path,
    vote_average: c.vote_average,
    vote_count: c.vote_count,
    release_date: c.release_date,
    genre_ids: c.genre_ids,
  };
}
