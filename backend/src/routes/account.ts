import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { USER_STATUSES, type AppUser, type AuthService, type UserStatus, type VerifiedToken } from "../services/auth.js";

/**
 * Rotas de conta (/api/me) e do painel de admin (/api/admin/*).
 * Nada aqui é cacheável: as respostas dependem de quem está logado.
 */
export function accountRoutes(service: AuthService | null) {
  return async function (fastify: FastifyInstance) {
    fastify.addHook("onSend", async (_req, reply) => {
      reply.header("Cache-Control", "no-store");
    });

    /** Valida o token "Authorization: Bearer <idToken>". Responde o erro e retorna null se falhar. */
    async function authenticate(req: FastifyRequest, reply: FastifyReply): Promise<VerifiedToken | null> {
      if (!service) {
        reply.status(503).send({ error: "User validation is not configured", code: "AUTH_NOT_CONFIGURED" });
        return null;
      }
      const header = req.headers.authorization ?? "";
      const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
      if (!token) {
        reply.status(401).send({ error: "Missing token", code: "UNAUTHENTICATED" });
        return null;
      }
      try {
        return await service.verifyToken(token);
      } catch {
        reply.status(401).send({ error: "Invalid or expired token", code: "UNAUTHENTICATED" });
        return null;
      }
    }

    async function requireAdmin(req: FastifyRequest, reply: FastifyReply): Promise<VerifiedToken | null> {
      const token = await authenticate(req, reply);
      if (!token) return null;
      const me = await service!.getUser(token.uid);
      // Exige e-mail verificado para não aceitar contas que só "dizem" ter o e-mail
      if (!me.isAdmin || !token.emailVerified) {
        reply.status(403).send({ error: "Admin access required", code: "FORBIDDEN" });
        return null;
      }
      return token;
    }

    // Status da conta de quem está logado
    fastify.get("/me", async (req, reply) => {
      const token = await authenticate(req, reply);
      if (!token) return reply;
      const me = await service!.getUser(token.uid);
      if (me.disabled) return reply.status(403).send({ error: "Account disabled", code: "DISABLED" });
      return { uid: me.uid, email: me.email, status: me.status, isAdmin: me.isAdmin && token.emailVerified };
    });

    // Lista de usuários + contagem por status
    fastify.get("/admin/users", async (req, reply) => {
      if (!(await requireAdmin(req, reply))) return reply;
      const users = await service!.listUsers();
      users.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
      const counts: Record<UserStatus | "total", number> = { total: users.length, pending: 0, approved: 0, rejected: 0 };
      for (const u of users) counts[u.status]++;
      return { users, counts };
    });

    // Altera o status de um usuário: { status: "approved" | "rejected" | "pending" }
    fastify.patch<{ Params: { uid: string }; Body: { status: UserStatus } }>(
      "/admin/users/:uid",
      {
        schema: {
          params: {
            type: "object",
            properties: { uid: { type: "string", minLength: 1, maxLength: 128 } },
            required: ["uid"],
          },
          body: {
            type: "object",
            properties: { status: { type: "string", enum: USER_STATUSES } },
            required: ["status"],
            additionalProperties: false,
          },
        },
      },
      async (req, reply) => {
        const admin = await requireAdmin(req, reply);
        if (!admin) return reply;

        let target: AppUser;
        try {
          target = await service!.getUser(req.params.uid);
        } catch {
          return reply.status(404).send({ error: "User not found", code: "NOT_FOUND" });
        }
        if (target.isAdmin) {
          return reply.status(400).send({ error: "Admins are always approved", code: "ADMIN_STATUS_LOCKED" });
        }
        const updated = await service!.setStatus(target.uid, req.body.status, admin.email ?? admin.uid);
        req.log.info({ admin: admin.uid, target: target.uid, status: req.body.status }, "user status changed");
        return updated;
      },
    );
  };
}
