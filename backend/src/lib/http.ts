import axios from "axios";
import type { FastifyReply } from "fastify";

export class BadRequest extends Error {}

/**
 * Executa o handler e converte erros em respostas HTTP adequadas.
 * Nunca expõe detalhes internos ou da TMDB ao cliente.
 */
export async function respond(
  reply: FastifyReply,
  load: () => Promise<unknown>,
  maxAgeSeconds = 300,
) {
  try {
    const data = await load();
    // Permite que navegador e CDN reutilizem respostas por alguns minutos
    reply.header(
      "Cache-Control",
      `public, max-age=${maxAgeSeconds}, stale-while-revalidate=${maxAgeSeconds * 4}`,
    );
    return reply.send(data);
  } catch (error) {
    reply.header("Cache-Control", "no-store");

    if (error instanceof BadRequest) {
      return reply.status(400).send({ error: error.message });
    }
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      if (status === 404) {
        return reply.status(404).send({ error: "Not found" });
      }
      if (status === 429) {
        return reply.status(503).send({ error: "Service busy, try again shortly" });
      }
      if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
        return reply.status(504).send({ error: "Upstream timeout" });
      }
      reply.log.warn({ status, code: error.code }, "TMDB request failed");
      return reply.status(502).send({ error: "Service temporarily unavailable" });
    }
    reply.log.error(error);
    return reply.status(500).send({ error: "Internal server error" });
  }
}

/** Lança BadRequest se o valor for null. */
export function required<T>(value: T | null, message: string): T {
  if (value === null) throw new BadRequest(message);
  return value;
}
