import type { FastifyReply, FastifyRequest } from "fastify";
import type { AppUser, AuthService, VerifiedToken } from "../services/auth.js";

export interface Caller {
  token: VerifiedToken;
  user: AppUser;
  /** Admin de fato: e-mail na lista E verificado pelo Google. */
  isAdmin: boolean;
}

/**
 * Verificações de acesso reutilizadas pelas rotas. Cada uma responde o erro
 * e retorna null quando o acesso é negado.
 */
export function createGuards(service: AuthService | null) {
  async function authenticate(req: FastifyRequest, reply: FastifyReply): Promise<Caller | null> {
    if (!service) {
      reply.status(503).send({ error: "User validation is not configured", code: "AUTH_NOT_CONFIGURED" });
      return null;
    }
    const header = req.headers.authorization ?? "";
    const raw = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
    if (!raw) {
      reply.status(401).send({ error: "Missing token", code: "UNAUTHENTICATED" });
      return null;
    }
    let token: VerifiedToken;
    try {
      token = await service.verifyToken(raw);
    } catch {
      reply.status(401).send({ error: "Invalid or expired token", code: "UNAUTHENTICATED" });
      return null;
    }
    const user = await service.getUser(token.uid);
    if (user.disabled) {
      reply.status(403).send({ error: "Account disabled", code: "DISABLED" });
      return null;
    }
    return { token, user, isAdmin: user.isAdmin && token.emailVerified };
  }

  async function requireApproved(req: FastifyRequest, reply: FastifyReply): Promise<Caller | null> {
    const caller = await authenticate(req, reply);
    if (!caller) return null;
    if (caller.user.status !== "approved") {
      reply.status(403).send({ error: "Account not approved", code: "NOT_APPROVED" });
      return null;
    }
    return caller;
  }

  async function requireAdmin(req: FastifyRequest, reply: FastifyReply): Promise<Caller | null> {
    const caller = await authenticate(req, reply);
    if (!caller) return null;
    if (!caller.isAdmin) {
      reply.status(403).send({ error: "Admin access required", code: "FORBIDDEN" });
      return null;
    }
    return caller;
  }

  return { authenticate, requireApproved, requireAdmin };
}
