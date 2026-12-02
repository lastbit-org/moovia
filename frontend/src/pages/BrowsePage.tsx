import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { SlidersHorizontal, X } from "lucide-react";
import { discoverInfinite, genresQuery, providersQuery, type DiscoverFilters } from "../api/queries";
import { MediaGrid } from "../components/MediaGrid";
import { EmptyState, ErrorState } from "../components/States";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { logoUrl } from "../lib/images";
import { flattenPages } from "../lib/pages";
import type { MediaType } from "../types/tmdb";

const SORTS: Record<MediaType, { value: string; label: string }[]> = {
  movie: [
    { value: "popularity.desc", label: "Populares" },
    { value: "vote_average.desc", label: "Mais bem avaliados" },
    { value: "primary_release_date.desc", label: "Lançamentos" },
    { value: "vote_count.desc", label: "Mais votados" },
    { value: "revenue.desc", label: "Maiores bilheterias" },
  ],
  tv: [
    { value: "popularity.desc", label: "Populares" },
    { value: "vote_average.desc", label: "Mais bem avaliadas" },
    { value: "first_air_date.desc", label: "Estreias recentes" },
    { value: "vote_count.desc", label: "Mais votadas" },
  ],
};

const RATINGS = [
  { value: "", label: "Qualquer nota" },
  { value: "6", label: "6+" },
  { value: "7", label: "7+" },
  { value: "8", label: "8+" },
];

const THIS_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: THIS_YEAR - 1949 + 2 }, (_, i) => String(THIS_YEAR + 1 - i));

const COPY: Record<MediaType, { title: string; subtitle: string; noun: string }> = {
  movie: { title: "Filmes", subtitle: "Do clássico ao lançamento: filtre por gênero, ano, nota e onde assistir.", noun: "filmes" },
  tv: { title: "Séries", subtitle: "Encontre sua próxima maratona por gênero, ano, nota e streaming.", noun: "séries" },
};

function toggleInList(list: string | null, id: string): string {
  const set = new Set((list ?? "").split(",").filter(Boolean));
  if (set.has(id)) set.delete(id);
  else set.add(id);
  return [...set].join(",");
}

export function BrowsePage({ media }: { media: MediaType }) {
  const [params, setParams] = useSearchParams();
  const copy = COPY[media];

  // `genre` (singular) é aceito por compatibilidade com links antigos
  const filters: DiscoverFilters = useMemo(
    () => ({
      genres: params.get("genres") ?? params.get("genre") ?? undefined,
      sort: params.get("sort") ?? undefined,
      year: params.get("year") ?? undefined,
      min_rating: params.get("min_rating") ?? undefined,
      providers: params.get("providers") ?? undefined,
    }),
    [params],
  );

  const genres = useQuery(genresQuery(media));
  const providers = useQuery(providersQuery(media));
  const results = useInfiniteQuery(discoverInfinite(media, filters));

  const selectedGenres = new Set((filters.genres ?? "").split(",").filter(Boolean));
  const selectedProviders = new Set((filters.providers ?? "").split(",").filter(Boolean));
  const activeCount = [filters.genres, filters.year, filters.min_rating, filters.providers].filter(Boolean).length;

  const genreTitle =
    selectedGenres.size === 1 ? genres.data?.find((g) => selectedGenres.has(String(g.id)))?.name : undefined;
  useDocumentTitle(genreTitle ? `${copy.title}: ${genreTitle}` : copy.title);

  const update = (key: string, value: string | null) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (key === "genres") next.delete("genre");
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );
  };

  const clearAll = () => {
    const sort = params.get("sort");
    setParams(sort ? { sort } : {}, { replace: true });
  };

  const items = useMemo(() => flattenPages(results.data?.pages), [results.data]);
  const total = results.data?.pages[0]?.total_results ?? 0;
  const sort = filters.sort ?? "popularity.desc";

  return (
    <div className="page container">
      <header className="page__header">
        <h1 className="page__title">{genreTitle ? `${copy.title} de ${genreTitle}` : copy.title}</h1>
        <p className="page__subtitle">{copy.subtitle}</p>
      </header>

      <div className="filters">
        <div className="filters__top">
          <div className="segmented segmented--scroll" role="tablist" aria-label="Ordenar por">
            {SORTS[media].map((s) => (
              <button
                key={s.value}
                type="button"
                role="tab"
                aria-selected={sort === s.value}
                className={sort === s.value ? "is-active" : ""}
                onClick={() => update("sort", s.value === "popularity.desc" ? null : s.value)}
              >
                {s.label}
              </button>
            ))}
          </div>
          <div className="filters__selects">
            <label className="select">
              <span className="sr-only">Ano</span>
              <select value={filters.year ?? ""} onChange={(e) => update("year", e.target.value || null)}>
                <option value="">Qualquer ano</option>
                {YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
            <label className="select">
              <span className="sr-only">Nota mínima</span>
              <select value={filters.min_rating ?? ""} onChange={(e) => update("min_rating", e.target.value || null)}>
                {RATINGS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="filters__group">
          <span className="filters__label">Gêneros</span>
          <div className="chips" role="group" aria-label="Gêneros">
            {genres.isPending
              ? Array.from({ length: 10 }, (_, i) => <span key={i} className="chip skeleton" style={{ width: 80 }} />)
              : genres.data?.map((g) => {
                  const on = selectedGenres.has(String(g.id));
                  return (
                    <button
                      key={g.id}
                      type="button"
                      className={`chip ${on ? "is-active" : ""}`}
                      aria-pressed={on}
                      onClick={() => update("genres", toggleInList(filters.genres ?? null, String(g.id)) || null)}
                    >
                      {g.name}
                    </button>
                  );
                })}
          </div>
        </div>

        {!!providers.data?.length && (
          <div className="filters__group">
            <span className="filters__label">Onde assistir</span>
            <div className="provider-picker" role="group" aria-label="Serviços de streaming">
              {providers.data.map((p) => {
                const on = selectedProviders.has(String(p.provider_id));
                return (
                  <button
                    key={p.provider_id}
                    type="button"
                    className={`provider-picker__item ${on ? "is-active" : ""}`}
                    aria-pressed={on}
                    title={p.provider_name}
                    aria-label={p.provider_name}
                    onClick={() => update("providers", toggleInList(filters.providers ?? null, String(p.provider_id)) || null)}
                  >
                    <img src={logoUrl(p.logo_path)} alt="" loading="lazy" width={40} height={40} />
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="filters__summary">
          <span className="filters__count">
            <SlidersHorizontal size={16} />
            {results.isPending ? "Buscando…" : `${total.toLocaleString("pt-BR")} ${copy.noun}`}
          </span>
          {activeCount > 0 && (
            <button type="button" className="btn btn--ghost btn--sm" onClick={clearAll}>
              <X size={14} /> Limpar filtros ({activeCount})
            </button>
          )}
        </div>
      </div>

      {results.error && !items.length ? (
        <ErrorState error={results.error} onRetry={() => results.refetch()} />
      ) : !results.isPending && items.length === 0 ? (
        <EmptyState
          title="Nenhum título com esses filtros"
          text="Tente remover alguns filtros ou escolher outro ano."
          action={
            <button type="button" className="btn btn--primary" onClick={clearAll}>
              Limpar filtros
            </button>
          }
        />
      ) : (
        <MediaGrid
          items={items}
          mediaType={media}
          loading={results.isPending}
          hasMore={results.hasNextPage}
          loadingMore={results.isFetchingNextPage}
          onLoadMore={() => results.fetchNextPage()}
        />
      )}
    </div>
  );
}
