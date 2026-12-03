import axios from "axios";
import http from "node:http";
import https from "node:https";
import { TtlCache } from "../lib/cache.js";

const BASE_URL = "https://api.themoviedb.org/3";
export const DEFAULT_LANGUAGE = "pt-BR";
export const DEFAULT_REGION = "BR";

const MINUTE = 60_000;
export const TTL = {
  short: 10 * MINUTE, // listas, trending, busca
  medium: 60 * MINUTE, // detalhes
  long: 24 * 60 * MINUTE, // gêneros, provedores
} as const;

const client = axios.create({
  baseURL: BASE_URL,
  timeout: 8000,
  params: { api_key: process.env.TMDB_API_KEY },
  httpAgent: new http.Agent({ keepAlive: true }),
  httpsAgent: new https.Agent({ keepAlive: true, maxSockets: 50 }),
});

const cache = new TtlCache<unknown>(3000);

type Params = Record<string, string | number | boolean | undefined>;

function cacheKey(path: string, params: Params): string {
  const sorted = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== "")
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return `${path}?${sorted}`;
}

/**
 * GET na TMDB com cache. Remove parâmetros vazios
 * para não poluir a chave de cache nem a requisição.
 */
export async function tmdbGet<T = unknown>(
  path: string,
  params: Params = {},
  ttl: number = TTL.short,
): Promise<T> {
  const clean: Params = {};
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") clean[k] = v;
  }
  const key = cacheKey(path, clean);
  return cache.getOrLoad(key, ttl, async () => {
    const { data } = await client.get(path, { params: clean });
    return data;
  }) as Promise<T>;
}

export function cacheSize(): number {
  return cache.size;
}

// ---------------------------------------------------------------------------
// Endpoints específicos
// ---------------------------------------------------------------------------

export type MediaType = "movie" | "tv";

export const MOVIE_LISTS = ["popular", "top_rated", "now_playing", "upcoming"] as const;
export const TV_LISTS = ["popular", "top_rated", "on_the_air", "airing_today"] as const;

export function getList(
  media: MediaType,
  list: string,
  page: number,
  language: string,
) {
  // region é usado pela TMDB em now_playing/upcoming para datas locais
  const region = media === "movie" ? DEFAULT_REGION : undefined;
  return tmdbGet(`/${media}/${list}`, { page, language, region });
}

export interface DiscoverOptions {
  page: number;
  language: string;
  genres?: string;
  sortBy?: string;
  year?: number;
  minRating?: number;
  providers?: string;
}

export function discover(media: MediaType, opts: DiscoverOptions) {
  const yearKey = media === "movie" ? "primary_release_year" : "first_air_date_year";
  const sortBy = opts.sortBy ?? "popularity.desc";
  // Ordenar por nota sem mínimo de votos traz títulos obscuros com 1 voto 10.0
  const minVotes = sortBy.startsWith("vote_average") ? 300 : 20;
  // Ordenar por data sem limite traz títulos que ainda nem saíram
  const today = new Date().toISOString().slice(0, 10);
  const dateLteKey = media === "movie" ? "primary_release_date.lte" : "first_air_date.lte";
  const isDateSort = sortBy.startsWith("primary_release_date") || sortBy.startsWith("first_air_date");

  return tmdbGet(`/discover/${media}`, {
    page: opts.page,
    language: opts.language,
    sort_by: sortBy,
    with_genres: opts.genres,
    [yearKey]: opts.year,
    "vote_average.gte": opts.minRating,
    "vote_count.gte": minVotes,
    [dateLteKey]: isDateSort ? today : undefined,
    with_watch_providers: opts.providers,
    watch_region: opts.providers ? DEFAULT_REGION : undefined,
    include_adult: false,
  });
}

export function getTrending(
  media: "all" | MediaType,
  timeWindow: "day" | "week",
  page: number,
  language: string,
) {
  return tmdbGet(`/trending/${media}/${timeWindow}`, { page, language });
}

/**
 * Detalhes completos em UMA requisição usando append_to_response.
 * Antes eram 5 chamadas separadas (detalhes, créditos, vídeos, similares, provedores).
 */
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const PROVIDER_COUNTRIES = [DEFAULT_REGION, "US", "PT"];

/**
 * Remove o que o app não usa para reduzir o payload (ex.: provedores de
 * todos os ~150 países, equipe técnica inteira). Séries grandes caíam de
 * ~360KB para algumas dezenas de KB.
 */
function slimMedia(data: Json): Json {
  const providers = data["watch/providers"]?.results ?? {};
  const region = PROVIDER_COUNTRIES.find((c) => providers[c]);
  const credits = data.credits ?? data.aggregate_credits;
  // Ordem = prioridade de exibição
  const KEY_JOBS = ["Director", "Creator", "Screenplay", "Writer", "Novel", "Story", "Original Music Composer", "Director of Photography", "Executive Producer"];
  const isTv = Array.isArray(data.created_by);
  const rank = (job: string) => {
    // Em séries, os criadores importam mais que os diretores de episódio
    if (isTv && job === "Creator") return -1;
    const i = KEY_JOBS.indexOf(job);
    return i === -1 ? Infinity : i;
  };

  // Criadores de séries vêm em created_by, não no crew
  const creators = (data.created_by ?? []).map((c: Json) => ({ ...c, job: "Creator" }));
  const seen = new Set<string>();
  const crew = [...creators, ...(credits?.crew ?? [])]
    .map((c: Json) => {
      const job = c.job ?? [...(c.jobs ?? [])].sort((a: Json, b: Json) => rank(a.job) - rank(b.job))[0]?.job;
      return { ...c, job };
    })
    .filter((c: Json) => {
      const key = `${c.id}-${c.job}`;
      if (rank(c.job) === Infinity || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a: Json, b: Json) => rank(a.job) - rank(b.job))
    .slice(0, 24);

  const { "watch/providers": _wp, aggregate_credits: _ac, release_dates, content_ratings, ...rest } = data;
  void _wp;
  void _ac;

  const certification =
    release_dates?.results
      ?.find((r: Json) => r.iso_3166_1 === DEFAULT_REGION)
      ?.release_dates?.find((d: Json) => d.certification)?.certification ??
    content_ratings?.results?.find((r: Json) => r.iso_3166_1 === DEFAULT_REGION)?.rating ??
    null;

  return {
    ...rest,
    certification,
    credits: {
      cast: (credits?.cast ?? []).slice(0, 30).map((c: Json) => ({
        id: c.id,
        name: c.name,
        profile_path: c.profile_path,
        character: c.character ?? c.roles?.[0]?.character ?? "",
        episode_count: c.total_episode_count,
      })),
      crew: crew.map((c: Json) => ({
        id: c.id,
        name: c.name,
        profile_path: c.profile_path,
        job: c.job,
      })),
    },
    recommendations: { results: (data.recommendations?.results ?? []).slice(0, 20) },
    watch_providers: region ? { region, ...providers[region] } : null,
    keywords: (data.keywords?.keywords ?? data.keywords?.results ?? []).slice(0, 15),
  };
}

function slimPerson(data: Json): Json {
  const { combined_credits, ...rest } = data;
  const pick = (c: Json) => ({
    id: c.id,
    media_type: c.media_type,
    title: c.title ?? c.name,
    poster_path: c.poster_path,
    backdrop_path: c.backdrop_path,
    release_date: c.release_date ?? c.first_air_date ?? "",
    vote_average: c.vote_average,
    vote_count: c.vote_count,
    popularity: c.popularity,
    character: c.character,
    job: c.job,
    department: c.department,
    episode_count: c.episode_count,
    genre_ids: c.genre_ids,
  });
  return {
    ...rest,
    credits: {
      cast: (combined_credits?.cast ?? []).map(pick),
      crew: (combined_credits?.crew ?? []).map(pick),
    },
  };
}

export async function getMovieFull(id: number, language: string) {
  return slimMedia(await getMovieRaw(id, language));
}

export async function getTvFull(id: number, language: string) {
  return slimMedia(await getTvRaw(id, language));
}

function getMovieRaw(id: number, language: string) {
  return tmdbGet<Json>(
    `/movie/${id}`,
    {
      language,
      append_to_response: "credits,videos,recommendations,watch/providers,release_dates,keywords",
      include_video_language: `${language.slice(0, 2)},en,null`,
    },
    TTL.medium,
  );
}

function getTvRaw(id: number, language: string) {
  return tmdbGet<Json>(
    `/tv/${id}`,
    {
      language,
      append_to_response: "aggregate_credits,videos,recommendations,watch/providers,content_ratings,keywords",
      include_video_language: `${language.slice(0, 2)},en,null`,
    },
    TTL.medium,
  );
}

export function getTvSeason(id: number, season: number, language: string) {
  return tmdbGet(`/tv/${id}/season/${season}`, { language }, TTL.medium);
}

export function getCollection(id: number, language: string) {
  return tmdbGet(`/collection/${id}`, { language }, TTL.medium);
}

export async function getPersonFull(id: number, language: string) {
  const data = slimPerson(await tmdbGet<Json>(
    `/person/${id}`,
    { language, append_to_response: "combined_credits,external_ids" },
    TTL.medium,
  ));
  // Muitas biografias não existem em pt-BR: cai para inglês nesse caso
  if (!data.biography && !language.startsWith("en")) {
    const en = await tmdbGet<{ biography?: string }>(`/person/${id}`, { language: "en-US" }, TTL.medium);
    return { ...data, biography: en.biography ?? "", biography_language: "en" };
  }
  return data;
}

export function search(
  type: "multi" | MediaType | "person",
  query: string,
  page: number,
  language: string,
) {
  return tmdbGet(`/search/${type}`, { query, page, language, include_adult: false });
}

export function getGenres(media: MediaType, language: string) {
  return tmdbGet(`/genre/${media}/list`, { language }, TTL.long);
}

export function getWatchProviderList(media: MediaType, language: string) {
  return tmdbGet(
    `/watch/providers/${media}`,
    { language, watch_region: DEFAULT_REGION },
    TTL.long,
  );
}

// ---------------------------------------------------------------------------
// Lote: resumo de vários títulos (usado pelas listas curadas)
// ---------------------------------------------------------------------------

const SUMMARY_FIELDS = [
  "id", "title", "name", "original_title", "original_name", "overview", "poster_path",
  "backdrop_path", "vote_average", "vote_count", "release_date", "first_air_date", "runtime",
] as const;

/** Executa tarefas com no máximo `limit` simultâneas (respeita o rate limit da TMDB). */
async function mapPool<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

export async function getBatch(media: MediaType, ids: number[], language: string) {
  const missing: number[] = [];
  const results = await mapPool(ids, 20, async (id) => {
    try {
      const d = await tmdbGet<Json>(`/${media}/${id}`, { language }, TTL.medium);
      const item: Json = { media_type: media, genre_ids: (d.genres ?? []).map((g: Json) => g.id) };
      for (const f of SUMMARY_FIELDS) if (d[f] !== undefined) item[f] = d[f];
      return item;
    } catch (error) {
      // Título removido/inexistente não derruba a lista inteira
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        missing.push(id);
        return null;
      }
      throw error;
    }
  });
  return { results: results.filter(Boolean), missing };
}
