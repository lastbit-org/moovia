export type MediaType = "movie" | "tv";

export interface Paginated<T> {
  page: number;
  results: T[];
  total_pages: number;
  total_results: number;
}

export interface Genre {
  id: number;
  name: string;
}

/** Item genérico de listas (filmes, séries ou resultados mistos). */
export interface MediaSummary {
  id: number;
  media_type?: MediaType | "person";
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  overview?: string;
  poster_path: string | null;
  backdrop_path?: string | null;
  vote_average: number;
  vote_count: number;
  release_date?: string;
  first_air_date?: string;
  genre_ids?: number[];
  popularity?: number;
  runtime?: number | null;
  profile_path?: string | null;
  known_for_department?: string;
  known_for?: MediaSummary[];
}

export interface Video {
  id: string;
  key: string;
  name: string;
  site: string;
  type: string;
  official?: boolean;
  iso_639_1?: string;
  published_at?: string;
}

export interface CastMember {
  id: number;
  name: string;
  profile_path: string | null;
  character: string;
  episode_count?: number;
}

export interface CrewMember {
  id: number;
  name: string;
  profile_path: string | null;
  job: string;
}

export interface Provider {
  provider_id: number;
  provider_name: string;
  logo_path: string | null;
  display_priority?: number;
}

export interface WatchProviders {
  region: string;
  link?: string;
  flatrate?: Provider[];
  free?: Provider[];
  ads?: Provider[];
  rent?: Provider[];
  buy?: Provider[];
}

export interface Keyword {
  id: number;
  name: string;
}

interface DetailsBase {
  id: number;
  overview: string;
  tagline?: string;
  poster_path: string | null;
  backdrop_path: string | null;
  vote_average: number;
  vote_count: number;
  genres: Genre[];
  status?: string;
  homepage?: string;
  original_language?: string;
  certification: string | null;
  credits: { cast: CastMember[]; crew: CrewMember[] };
  videos?: { results: Video[] };
  recommendations: { results: MediaSummary[] };
  watch_providers: WatchProviders | null;
  keywords: Keyword[];
  production_companies?: { id: number; name: string; logo_path: string | null }[];
  spoken_languages?: { english_name: string; name: string; iso_639_1: string }[];
}

export interface MovieDetails extends DetailsBase {
  title: string;
  original_title: string;
  release_date: string;
  runtime: number | null;
  budget: number;
  revenue: number;
  imdb_id?: string | null;
  belongs_to_collection: {
    id: number;
    name: string;
    poster_path: string | null;
    backdrop_path: string | null;
  } | null;
}

export interface SeasonSummary {
  id: number;
  name: string;
  overview: string | null;
  season_number: number;
  episode_count: number;
  poster_path: string | null;
  air_date: string | null;
  vote_average?: number;
}

export interface EpisodeSummary {
  id: number;
  name: string;
  episode_number: number;
  season_number: number;
  air_date: string | null;
  still_path?: string | null;
  overview?: string;
}

export interface TVDetails extends DetailsBase {
  name: string;
  original_name: string;
  first_air_date: string;
  last_air_date?: string;
  episode_run_time?: number[];
  number_of_seasons: number;
  number_of_episodes: number;
  in_production?: boolean;
  type?: string;
  networks?: { id: number; name: string; logo_path: string | null }[];
  created_by?: { id: number; name: string; profile_path: string | null }[];
  seasons: SeasonSummary[];
  next_episode_to_air?: EpisodeSummary | null;
  last_episode_to_air?: EpisodeSummary | null;
}

export interface Episode {
  id: number;
  name: string;
  overview: string | null;
  episode_number: number;
  season_number: number;
  air_date: string | null;
  runtime: number | null;
  still_path: string | null;
  vote_average: number;
  vote_count: number;
}

export interface SeasonDetails {
  id: number;
  name: string;
  overview: string | null;
  season_number: number;
  air_date: string | null;
  poster_path: string | null;
  episodes: Episode[];
}

export interface Collection {
  id: number;
  name: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  parts: MediaSummary[];
}

export interface PersonCredit {
  id: number;
  media_type: MediaType;
  title: string;
  poster_path: string | null;
  backdrop_path: string | null;
  release_date: string;
  vote_average: number;
  vote_count: number;
  popularity: number;
  character?: string;
  job?: string;
  department?: string;
  episode_count?: number;
  genre_ids?: number[];
}

export interface PersonDetails {
  id: number;
  name: string;
  profile_path: string | null;
  biography: string;
  biography_language?: string;
  birthday: string | null;
  deathday: string | null;
  place_of_birth: string | null;
  known_for_department: string | null;
  also_known_as?: string[];
  homepage?: string | null;
  imdb_id?: string | null;
  external_ids?: {
    instagram_id?: string | null;
    twitter_id?: string | null;
    imdb_id?: string | null;
    tiktok_id?: string | null;
  };
  credits: { cast: PersonCredit[]; crew: PersonCredit[] };
}

export interface ProviderList {
  results: (Provider & { display_priorities?: Record<string, number> })[];
}
