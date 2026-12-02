import type { FastifyInstance } from "fastify";
import { getPersonFull, getTrending, search } from "../services/tmdb.js";
import { BadRequest, required, respond } from "../lib/http.js";
import {
  parseId,
  parseLanguage,
  parsePage,
  parseSearchQuery,
  parseTimeWindow,
} from "../lib/validation.js";

type Query = Record<string, string | undefined>;

const SEARCH_TYPES = new Set(["multi", "movie", "tv", "person"]);

export async function searchRoutes(fastify: FastifyInstance) {
  // GET /api/search?q=...&type=multi|movie|tv|person&page=1
  fastify.get<{ Querystring: Query }>("/", (req, reply) =>
    respond(reply, () => {
      const q = required(
        parseSearchQuery(req.query.q),
        'Query parameter "q" is required (max 100 characters)',
      );
      const page = required(parsePage(req.query.page), "Invalid page");
      const type = req.query.type ?? "multi";
      if (!SEARCH_TYPES.has(type)) throw new BadRequest("Invalid search type");
      return search(type as "multi", q, page, parseLanguage(req.query.language));
    }, 600),
  );
}

export async function trendingRoutes(fastify: FastifyInstance) {
  // GET /api/trending?time_window=day|week&page=1
  fastify.get<{ Querystring: Query }>("/", (req, reply) =>
    respond(reply, () => {
      const page = required(parsePage(req.query.page), "Invalid page");
      return getTrending("all", parseTimeWindow(req.query.time_window), page, parseLanguage(req.query.language));
    }),
  );
}

export async function personRoutes(fastify: FastifyInstance) {
  // GET /api/person/:id → detalhes + créditos combinados (filmes e séries)
  fastify.get<{ Params: { id: string }; Querystring: Query }>("/:id", (req, reply) =>
    respond(
      reply,
      () => getPersonFull(required(parseId(req.params.id), "Invalid id"), parseLanguage(req.query.language)),
      3600,
    ),
  );
}
