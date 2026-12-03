import { DEFAULT_LANGUAGE } from "../services/tmdb.js";

/** A TMDB não serve páginas acima de 500. */
export const PAGE_MAX = 500;
const ID_MAX = 2_147_483_647;
const SEARCH_QUERY_MAX_LENGTH = 100;

function toInt(value: string | undefined): number | null {
  if (value === undefined || value === "") return null;
  if (!/^\d+$/.test(value)) return null;
  const n = Number(value);
  return Number.isSafeInteger(n) ? n : null;
}

/** Página: inteiro entre 1 e 500. Ausente → 1. Inválida → null. */
export function parsePage(value: string | undefined): number | null {
  if (value === undefined || value === "") return 1;
  const n = toInt(value);
  if (n === null || n < 1 || n > PAGE_MAX) return null;
  return n;
}

/** ID TMDB: inteiro positivo de 32 bits. */
export function parseId(value: string | undefined): number | null {
  const n = toInt(value);
  if (n === null || n < 1 || n > ID_MAX) return null;
  return n;
}

/** Busca: 1 a 100 caracteres após trim. */
export function parseSearchQuery(value: string | undefined): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > SEARCH_QUERY_MAX_LENGTH) return null;
  return trimmed;
}

/** Idioma no formato "pt" ou "pt-BR". Padrão: pt-BR. */
export function parseLanguage(value: string | undefined): string {
  if (value && /^[a-z]{2}(-[A-Z]{2})?$/.test(value)) return value;
  return DEFAULT_LANGUAGE;
}

export function parseTimeWindow(value: string | undefined): "day" | "week" {
  return value === "day" ? "day" : "week";
}

/** Lista de IDs separados por vírgula (gêneros, provedores). Máx. 10 itens. */
export function parseIdList(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const ids = value
    .split(",")
    .map((v) => toInt(v.trim()))
    .filter((n): n is number => n !== null && n > 0 && n < 100_000)
    .slice(0, 10);
  return ids.length ? ids.join(",") : undefined;
}

export const BATCH_MAX = 100;

/** IDs de títulos para busca em lote: únicos, válidos, no máximo 100. */
export function parseBatchIds(value: string | undefined): number[] | null {
  if (!value) return null;
  const ids = [...new Set(value.split(",").map((v) => parseId(v.trim())))].filter((n): n is number => n !== null);
  if (ids.length === 0 || ids.length > BATCH_MAX) return null;
  return ids;
}

const SORT_OPTIONS = new Set([
  "popularity.desc",
  "vote_average.desc",
  "vote_count.desc",
  "primary_release_date.desc",
  "first_air_date.desc",
  "revenue.desc",
]);

export function parseSort(value: string | undefined): string | undefined {
  return value && SORT_OPTIONS.has(value) ? value : undefined;
}

export function parseYear(value: string | undefined): number | undefined {
  const n = toInt(value);
  if (n === null || n < 1874 || n > new Date().getFullYear() + 5) return undefined;
  return n;
}

export function parseMinRating(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0 || n > 10) return undefined;
  return n;
}
