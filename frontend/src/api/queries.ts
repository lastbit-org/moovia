import { infiniteQueryOptions, queryOptions, type QueryClient } from "@tanstack/react-query";
import { apiGet } from "./client";
import type {
  Collection,
  Genre,
  MediaSummary,
  MediaType,
  MovieDetails,
  Paginated,
  PersonDetails,
  ProviderList,
  SeasonDetails,
  TVDetails,
} from "../types/tmdb";

const MAX_PAGE = 500;

function nextPage(last: Paginated<unknown>) {
  return last.page < Math.min(last.total_pages, MAX_PAGE) ? last.page + 1 : undefined;
}

export type MovieList = "popular" | "top_rated" | "now_playing" | "upcoming";
export type TvList = "popular" | "top_rated" | "on_the_air" | "airing_today";

export const listQuery = (media: MediaType, list: MovieList | TvList, page = 1) =>
  queryOptions({
    queryKey: ["list", media, list, page],
    queryFn: ({ signal }) => apiGet<Paginated<MediaSummary>>(`/${mediaPath(media)}/${list}`, { page }, signal),
  });

export const trendingQuery = (media: "all" | MediaType, window: "day" | "week", page = 1) =>
  queryOptions({
    queryKey: ["trending", media, window, page],
    queryFn: ({ signal }) =>
      media === "all"
        ? apiGet<Paginated<MediaSummary>>("/trending", { time_window: window, page }, signal)
        : apiGet<Paginated<MediaSummary>>(`/${mediaPath(media)}/trending`, { time_window: window, page }, signal),
  });

export interface DiscoverFilters {
  genres?: string;
  sort?: string;
  year?: string;
  min_rating?: string;
  providers?: string;
}

export const discoverInfinite = (media: MediaType, filters: DiscoverFilters) =>
  infiniteQueryOptions({
    queryKey: ["discover", media, filters],
    queryFn: ({ pageParam, signal }) =>
      apiGet<Paginated<MediaSummary>>(`/${mediaPath(media)}/discover`, { ...filters, page: pageParam }, signal),
    initialPageParam: 1,
    getNextPageParam: nextPage,
  });

export type SearchType = "multi" | "movie" | "tv" | "person";

export const searchInfinite = (query: string, type: SearchType) =>
  infiniteQueryOptions({
    queryKey: ["search", type, query],
    queryFn: ({ pageParam, signal }) =>
      apiGet<Paginated<MediaSummary>>("/search", { q: query, type, page: pageParam }, signal),
    initialPageParam: 1,
    getNextPageParam: nextPage,
    enabled: query.length > 0,
  });

export const searchPreviewQuery = (query: string) =>
  queryOptions({
    queryKey: ["search", "multi", query, "preview"],
    queryFn: ({ signal }) => apiGet<Paginated<MediaSummary>>("/search", { q: query, type: "multi" }, signal),
    enabled: query.length >= 2,
    staleTime: 10 * 60_000,
  });

/** Detalhes de filme ou série. */
export const detailsQuery = (media: MediaType, id: number | string) =>
  queryOptions<MovieDetails | TVDetails>({
    queryKey: [media, String(id)],
    queryFn: ({ signal }) => apiGet<MovieDetails | TVDetails>(`/${mediaPath(media)}/${id}`, {}, signal),
    staleTime: 30 * 60_000,
  });

/** Resumo de vários títulos de uma vez (listas curadas), na ordem pedida. */
export const batchQuery = (media: MediaType, ids: number[]) =>
  queryOptions({
    queryKey: ["batch", media, ids.join(",")],
    queryFn: ({ signal }) =>
      apiGet<{ results: MediaSummary[]; missing: number[] }>(`/${mediaPath(media)}/batch`, { ids: ids.join(",") }, signal),
    staleTime: 60 * 60_000,
    enabled: ids.length > 0,
  });

export const seasonQuery = (id: number | string, season: number) =>
  queryOptions({
    queryKey: ["tv", String(id), "season", season],
    queryFn: ({ signal }) => apiGet<SeasonDetails>(`/tv/${id}/season/${season}`, {}, signal),
    staleTime: 30 * 60_000,
  });

export const collectionQuery = (id: number) =>
  queryOptions({
    queryKey: ["collection", id],
    queryFn: ({ signal }) => apiGet<Collection>(`/collection/${id}`, {}, signal),
    staleTime: 60 * 60_000,
  });

export const personQuery = (id: number | string) =>
  queryOptions({
    queryKey: ["person", String(id)],
    queryFn: ({ signal }) => apiGet<PersonDetails>(`/person/${id}`, {}, signal),
    staleTime: 60 * 60_000,
  });

export const genresQuery = (media: MediaType) =>
  queryOptions({
    queryKey: ["genres", media],
    queryFn: ({ signal }) => apiGet<{ genres: Genre[] }>(`/genres/${media}`, {}, signal),
    staleTime: Infinity,
    select: (d) => d.genres,
  });

export const providersQuery = (media: MediaType) =>
  queryOptions({
    queryKey: ["providers", media],
    queryFn: ({ signal }) => apiGet<ProviderList>(`/${mediaPath(media)}/providers`, {}, signal),
    staleTime: Infinity,
    select: (d) =>
      [...d.results]
        .sort((a, b) => (a.display_priorities?.BR ?? 999) - (b.display_priorities?.BR ?? 999))
        .slice(0, 16),
  });

export function mediaPath(media: MediaType) {
  return media === "movie" ? "movies" : "tv";
}

/** Pré-carrega detalhes ao passar o mouse/focar em um card: navegação instantânea. */
export function prefetchDetails(client: QueryClient, media: MediaType | "person", id: number) {
  if (media === "person") void client.prefetchQuery(personQuery(id));
  else void client.prefetchQuery(detailsQuery(media, id));
}
