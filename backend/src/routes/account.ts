import type { FastifyInstance } from "fastify";
import { createGuards } from "../lib/guards.js";
import { USER_STATUSES, type AppUser, type AuthService, type UserStatus } from "../services/auth.js";

/**
 * Rotas de conta (/api/me) e do painel de admin (/api/admin/*).
 * Nada aqui é cacheável: as respostas dependem de quem está logado.
 */
export function accountRoutes(service: AuthService | null) {
  return async function (fastify: FastifyInstance) {
    fastify.addHook("onSend", async (_req, reply) => {
      reply.header("Cache-Control", "no-store");
    });

    const { authenticate, requireAdmin } = createGuards(service);

    // Status da conta de quem está logado
    fastify.get("/me", async (req, reply) => {
      const caller = await authenticate(req, reply);
      if (!caller) return reply;
      const { user } = caller;
      return { uid: user.uid, email: user.email, status: user.status, isAdmin: caller.isAdmin };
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
        const updated = await service!.setStatus(target.uid, req.body.status, admin.user.email ?? admin.user.uid);
        req.log.info({ admin: admin.user.uid, target: target.uid, status: req.body.status }, "user status changed");
        return updated;
      },
    );
  };
}
