import type { FastifyInstance, FastifyReply } from "fastify";
import { createGuards } from "../lib/guards.js";
import { parseId } from "../lib/validation.js";
import type { AuthService } from "../services/auth.js";
import type { CommentStore } from "../services/comments.js";

export const COMMENT_MAX_LENGTH = 2000;
const PAGE_SIZE = 20;
/** Intervalo mínimo entre comentários do mesmo usuário (anti-flood). */
const POST_INTERVAL_MS = 10_000;

type MediaParams = { media: string; id: string };
type CommentParams = MediaParams & { commentId: string };
type CommentBody = { text: string; spoiler?: boolean };

const bodySchema = {
  type: "object",
  properties: {
    text: { type: "string", minLength: 1, maxLength: COMMENT_MAX_LENGTH * 2 },
    spoiler: { type: "boolean" },
  },
  required: ["text"],
  additionalProperties: false,
};

/** Normaliza o texto: remove espaços nas pontas e linhas em branco em excesso. */
function cleanText(raw: string): string {
  return raw.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

/**
 * GET    /api/comments/:media/:id               público
 * POST   /api/comments/:media/:id               conta aprovada
 * PATCH  /api/comments/:media/:id/:commentId    autor
 * DELETE /api/comments/:media/:id/:commentId    autor ou admin
 */
export function commentRoutes(service: AuthService | null, store: CommentStore | null) {
  return async function (fastify: FastifyInstance) {
    const { requireApproved, authenticate } = createGuards(service);
    const lastPost = new Map<string, number>();

    fastify.addHook("onSend", async (_req, reply) => {
      reply.header("Cache-Control", "no-store");
    });

    /** Valida :media/:id e devolve a chave "movie:603", ou responde 400/503. */
    function mediaKey(params: MediaParams, reply: FastifyReply): string | null {
      if (!store) {
        reply.status(503).send({ error: "Comments are not configured", code: "COMMENTS_NOT_CONFIGURED" });
        return null;
      }
      const id = parseId(params.id);
      if ((params.media !== "movie" && params.media !== "tv") || id === null) {
        reply.status(400).send({ error: "Invalid media", code: "BAD_REQUEST" });
        return null;
      }
      return `${params.media}:${id}`;
    }

    function validText(body: CommentBody, reply: FastifyReply): string | null {
      const text = cleanText(body.text);
      if (!text || text.length > COMMENT_MAX_LENGTH) {
        reply.status(400).send({ error: `Comment must have 1 to ${COMMENT_MAX_LENGTH} characters`, code: "BAD_REQUEST" });
        return null;
      }
      return text;
    }

    fastify.get<{ Params: MediaParams; Querystring: { cursor?: string } }>("/:media/:id", async (req, reply) => {
      const key = mediaKey(req.params, reply);
      if (!key) return reply;
      const cursor = typeof req.query.cursor === "string" && /^[A-Za-z0-9]{1,40}$/.test(req.query.cursor) ? req.query.cursor : null;
      return store!.list(key, cursor, PAGE_SIZE);
    });

    fastify.post<{ Params: MediaParams; Body: CommentBody }>("/:media/:id", { schema: { body: bodySchema } }, async (req, reply) => {
      const key = mediaKey(req.params, reply);
      if (!key) return reply;
      const caller = await requireApproved(req, reply);
      if (!caller) return reply;
      const text = validText(req.body, reply);
      if (!text) return reply;

      const now = Date.now();
      const last = lastPost.get(caller.user.uid) ?? 0;
      if (now - last < POST_INTERVAL_MS) {
        return reply.status(429).send({ error: "Wait a few seconds before commenting again", code: "TOO_FAST" });
      }
      lastPost.set(caller.user.uid, now);
      if (lastPost.size > 10_000) lastPost.clear();

      // Nome e foto vêm da conta, nunca do cliente
      const comment = await store!.create(key, {
        uid: caller.user.uid,
        authorName: caller.user.name ?? caller.user.email?.split("@")[0] ?? "Usuário",
        authorPhoto: caller.user.photoURL,
        text,
        spoiler: req.body.spoiler === true,
      });
      return reply.status(201).send(comment);
    });

    fastify.patch<{ Params: CommentParams; Body: CommentBody }>(
      "/:media/:id/:commentId",
      { schema: { body: bodySchema } },
      async (req, reply) => {
        const key = mediaKey(req.params, reply);
        if (!key) return reply;
        const caller = await requireApproved(req, reply);
        if (!caller) return reply;
        const text = validText(req.body, reply);
        if (!text) return reply;

        const existing = await store!.get(key, req.params.commentId);
        if (!existing) return reply.status(404).send({ error: "Comment not found", code: "NOT_FOUND" });
        if (existing.uid !== caller.user.uid) {
          return reply.status(403).send({ error: "Only the author can edit", code: "FORBIDDEN" });
        }
        return store!.update(key, existing.id, { text, spoiler: req.body.spoiler === true });
      },
    );

    fastify.delete<{ Params: CommentParams }>("/:media/:id/:commentId", async (req, reply) => {
      const key = mediaKey(req.params, reply);
      if (!key) return reply;
      // Excluir não exige aprovação: quem foi rejeitado ainda pode apagar o que escreveu
      const caller = await authenticate(req, reply);
      if (!caller) return reply;

      const existing = await store!.get(key, req.params.commentId);
      if (!existing) return reply.status(404).send({ error: "Comment not found", code: "NOT_FOUND" });
      if (existing.uid !== caller.user.uid && !caller.isAdmin) {
        return reply.status(403).send({ error: "Only the author or an admin can delete", code: "FORBIDDEN" });
      }
      await store!.remove(key, existing.id);
      if (existing.uid !== caller.user.uid) {
        req.log.info({ admin: caller.user.uid, comment: existing.id, media: key }, "comment removed by admin");
      }
      return reply.status(204).send();
    });
  };
}
