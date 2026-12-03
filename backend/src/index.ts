import "dotenv/config";
import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import compress from "@fastify/compress";
import {
  collectionRoutes,
  genreRoutes,
  movieRoutes,
  tvRoutes,
} from "./routes/media.js";
import { personRoutes, searchRoutes, trendingRoutes } from "./routes/misc.js";
import { cacheSize } from "./services/tmdb.js";
import { accountRoutes } from "./routes/account.js";
import { createFirebaseAuthService, initFirebaseAdmin } from "./services/auth.js";
import { createFirestoreCommentStore } from "./services/comments.js";
import { commentRoutes } from "./routes/comments.js";

// Cloud Run usa PORT=8080 por padrão; localmente usamos 3001
const PORT = parseInt(process.env.PORT ?? "3001", 10);
const isProduction = process.env.NODE_ENV === "production";

if (!process.env.TMDB_API_KEY) {
  console.error("[STARTUP] TMDB_API_KEY is required.");
  process.exit(1);
}

const fastify = Fastify({
  logger: { level: isProduction ? "info" : "warn" },
  // Cloud Run fica atrás de um proxy: necessário para o rate limit ver o IP real
  trustProxy: true,
});

await fastify.register(helmet, {
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: "cross-origin" },
});

await fastify.register(compress, { global: true, threshold: 1024 });

await fastify.register(rateLimit, {
  // Uma página do app dispara várias chamadas em paralelo; 60/min era pouco
  max: isProduction ? 300 : 1000,
  timeWindow: "1 minute",
  allowList: (req) => req.url === "/api/health",
});

await fastify.register(cors, {
  origin: process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(",").map((o) => o.trim())
    : ["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost", "http://127.0.0.1"],
  methods: ["GET", "POST", "PATCH", "DELETE"],
  allowedHeaders: ["Authorization", "Content-Type"],
});

fastify.get("/api/health", async () => ({ status: "ok", cache: cacheSize() }));

await fastify.register(movieRoutes, { prefix: "/api/movies" });
await fastify.register(tvRoutes, { prefix: "/api/tv" });
await fastify.register(genreRoutes, { prefix: "/api/genres" });
await fastify.register(collectionRoutes, { prefix: "/api/collection" });
await fastify.register(personRoutes, { prefix: "/api/person" });
await fastify.register(searchRoutes, { prefix: "/api/search" });
await fastify.register(trendingRoutes, { prefix: "/api/trending" });

// Firebase Admin: validação de usuários e comentários. Sem credenciais, ficam desativados.
const firebaseApp = initFirebaseAdmin(fastify.log);
const authService = firebaseApp ? createFirebaseAuthService(firebaseApp) : null;
const commentStore = firebaseApp ? createFirestoreCommentStore(firebaseApp) : null;
await fastify.register(accountRoutes(authService), { prefix: "/api" });
await fastify.register(commentRoutes(authService, commentStore), { prefix: "/api/comments" });

fastify.setNotFoundHandler((_request, reply) => {
  reply.status(404).send({ error: "Not found" });
});

fastify.setErrorHandler((error, _request, reply) => {
  fastify.log.error(error);
  const status = (error as { statusCode?: number }).statusCode;
  if (status && status >= 400 && status < 500) {
    return reply.status(status).send({ error: (error as Error).message });
  }
  return reply.status(500).send({ error: "Internal server error" });
});

try {
  await fastify.listen({ port: PORT, host: "0.0.0.0" });
} catch (err) {
  fastify.log.error(err, "Failed to listen");
  process.exit(1);
}
