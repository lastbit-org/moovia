import type { FastifyInstance } from "fastify";
import {
  MOVIE_LISTS,
  TV_LISTS,
  discover,
  getCollection,
  getGenres,
  getList,
  getMovieFull,
  getTrending,
  getTvFull,
  getTvSeason,
  getWatchProviderList,
  getBatch,
  type MediaType,
} from "../services/tmdb.js";
import { BadRequest, required, respond } from "../lib/http.js";
import {
  parseBatchIds,
  parseId,
  parseIdList,
  parseLanguage,
  parseMinRating,
  parsePage,
  parseSort,
  parseTimeWindow,
  parseYear,
} from "../lib/validation.js";

type Query = Record<string, string | undefined>;

/**
 * Rotas compartilhadas por filmes (/api/movies) e séries (/api/tv).
 */
function registerMediaRoutes(fastify: FastifyInstance, media: MediaType) {
  const lists: readonly string[] = media === "movie" ? MOVIE_LISTS : TV_LISTS;

  // Lista de provedores de streaming disponíveis no Brasil
  fastify.get<{ Querystring: Query }>("/providers", (req, reply) =>
    respond(reply, () => getWatchProviderList(media, parseLanguage(req.query.language)), 86400),
  );

  // Vários títulos de uma vez: /batch?ids=1,2,3 (máx. 100), na ordem pedida
  fastify.get<{ Querystring: Query }>("/batch", (req, reply) =>
    respond(
      reply,
      () => getBatch(media, required(parseBatchIds(req.query.ids), "Invalid ids (1 to 100)"), parseLanguage(req.query.language)),
      3600,
    ),
  );

    // Descoberta com filtros (gêneros, ordenação, ano, nota mínima, provedores)
  fastify.get<{ Querystring: Query }>("/discover", (req, reply) =>
    respond(reply, () => {
      const q = req.query;
      const page = required(parsePage(q.page), "Invalid page");
      return discover(media, {
        page,
        language: parseLanguage(q.language),
        genres: parseIdList(q.genres ?? q.genre),
        sortBy: parseSort(q.sort),
        year: parseYear(q.year),
        minRating: parseMinRating(q.min_rating),
        providers: parseIdList(q.providers),
      });
    }),
  );

  fastify.get<{ Querystring: Query }>("/trending", (req, reply) =>
    respond(reply, () => {
      const page = required(parsePage(req.query.page), "Invalid page");
      return getTrending(media, parseTimeWindow(req.query.time_window), page, parseLanguage(req.query.language));
    }),
  );

  fastify.get<{ Params: { id: string; season: string }; Querystring: Query }>(
    "/:id/season/:season",
    (req, reply) =>
      respond(reply, () => {
        if (media !== "tv") throw new BadRequest("Seasons are only available for TV");
        const id = required(parseId(req.params.id), "Invalid id");
        const season = Number(req.params.season);
        if (!Number.isInteger(season) || season < 0 || season > 999) {
          throw new BadRequest("Invalid season number");
        }
        return getTvSeason(id, season, parseLanguage(req.query.language));
      }, 3600),
  );

  // /:list (popular, top_rated...) e /:id compartilham o mesmo segmento
  fastify.get<{ Params: { key: string }; Querystring: Query }>("/:key", (req, reply) =>
    respond(
      reply,
      () => {
        const { key } = req.params;
        const language = parseLanguage(req.query.language);

        if (lists.includes(key)) {
          const page = required(parsePage(req.query.page), "Invalid page");
          // Compatibilidade: /popular?genre=X → discover por gênero
          const genres = parseIdList(req.query.genre ?? req.query.genres);
          if (key === "popular" && genres) {
            return discover(media, { page, language, genres });
          }
          return getList(media, key, page, language);
        }

        const id = required(parseId(key), "Invalid id");
        return media === "movie" ? getMovieFull(id, language) : getTvFull(id, language);
      },
      600,
    ),
  );
}

export async function movieRoutes(fastify: FastifyInstance) {
  registerMediaRoutes(fastify, "movie");
}

export async function tvRoutes(fastify: FastifyInstance) {
  registerMediaRoutes(fastify, "tv");
}

export async function genreRoutes(fastify: FastifyInstance) {
  fastify.get<{ Params: { media: string }; Querystring: Query }>("/:media", (req, reply) =>
    respond(
      reply,
      () => {
        const media = req.params.media;
        if (media !== "movie" && media !== "tv") throw new BadRequest("Invalid media type");
        return getGenres(media, parseLanguage(req.query.language));
      },
      86400,
    ),
  );
}

export async function collectionRoutes(fastify: FastifyInstance) {
  fastify.get<{ Params: { id: string }; Querystring: Query }>("/:id", (req, reply) =>
    respond(
      reply,
      () => getCollection(required(parseId(req.params.id), "Invalid id"), parseLanguage(req.query.language)),
      3600,
    ),
  );
}
