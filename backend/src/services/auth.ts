import { applicationDefault, cert, getApps, initializeApp, type App, type Credential } from "firebase-admin/app";
import { getAuth, type UserRecord } from "firebase-admin/auth";

export type UserStatus = "pending" | "approved" | "rejected";
export const USER_STATUSES: UserStatus[] = ["pending", "approved", "rejected"];

export interface AppUser {
  uid: string;
  email: string | null;
  name: string | null;
  photoURL: string | null;
  createdAt: string | null;
  lastSignInAt: string | null;
  disabled: boolean;
  status: UserStatus;
  isAdmin: boolean;
  reviewedAt: string | null;
  reviewedBy: string | null;
}

export interface VerifiedToken {
  uid: string;
  email: string | null;
  emailVerified: boolean;
}

/**
 * Operações de conta usadas pelas rotas. Abstraído para que as rotas
 * possam ser testadas sem um projeto Firebase real.
 */
export interface AuthService {
  verifyToken(token: string): Promise<VerifiedToken>;
  getUser(uid: string): Promise<AppUser>;
  listUsers(): Promise<AppUser[]>;
  setStatus(uid: string, status: UserStatus, reviewerEmail: string): Promise<AppUser>;
}

// ---------------------------------------------------------------------------
// Administradores: e-mails em ADMIN_EMAILS (separados por vírgula)
// ---------------------------------------------------------------------------

const adminEmails = new Set(
  (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
);

export function isAdminEmail(email: string | null | undefined): boolean {
  return Boolean(email) && adminEmails.has(email!.toLowerCase());
}

export function adminCount(): number {
  return adminEmails.size;
}

// ---------------------------------------------------------------------------
// Implementação com Firebase Admin SDK
// ---------------------------------------------------------------------------

interface StatusClaims {
  status?: UserStatus;
  reviewedAt?: string;
  reviewedBy?: string;
}

function toAppUser(u: UserRecord): AppUser {
  const claims = (u.customClaims ?? {}) as StatusClaims;
  const isAdmin = isAdminEmail(u.email);
  return {
    uid: u.uid,
    email: u.email ?? null,
    name: u.displayName ?? null,
    photoURL: u.photoURL ?? null,
    createdAt: u.metadata.creationTime ? new Date(u.metadata.creationTime).toISOString() : null,
    lastSignInAt: u.metadata.lastSignInTime ? new Date(u.metadata.lastSignInTime).toISOString() : null,
    disabled: u.disabled,
    // Administradores são sempre aprovados
    status: isAdmin ? "approved" : (claims.status ?? "pending"),
    isAdmin,
    reviewedAt: claims.reviewedAt ?? null,
    reviewedBy: claims.reviewedBy ?? null,
  };
}

/**
 * Credenciais, em ordem de preferência:
 *  1. FIREBASE_SERVICE_ACCOUNT: JSON da conta de serviço (texto puro ou base64)
 *  2. Application Default Credentials: GOOGLE_APPLICATION_CREDENTIALS local,
 *     ou a conta de serviço do próprio Cloud Run (K_SERVICE definido)
 * Sem nenhuma delas, a validação de usuários fica desativada.
 */
function resolveCredential(): Credential | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (raw) {
    const json = raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
    return cert(JSON.parse(json));
  }
  if (process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.K_SERVICE) {
    return applicationDefault();
  }
  return null;
}

/**
 * Inicializa o Firebase Admin (compartilhado por autenticação e comentários).
 * Retorna null sem credenciais: os recursos que dependem dele ficam desativados.
 */
export function initFirebaseAdmin(log: { warn: (msg: string) => void }): App | null {
  let credential: Credential | null;
  try {
    credential = resolveCredential();
  } catch {
    log.warn("[firebase] FIREBASE_SERVICE_ACCOUNT inválido: validação de usuários e comentários desativados");
    return null;
  }
  if (!credential) {
    log.warn("[firebase] Sem credenciais do Firebase Admin: validação de usuários e comentários desativados");
    return null;
  }
  if (adminCount() === 0) {
    log.warn("[auth] ADMIN_EMAILS vazio: ninguém conseguirá acessar o painel de admin");
  }
  return getApps()[0] ?? initializeApp({ credential, projectId: process.env.FIREBASE_PROJECT_ID });
}

export function createFirebaseAuthService(app: App): AuthService {
  const auth = getAuth(app);

  return {
    async verifyToken(token) {
      const decoded = await auth.verifyIdToken(token);
      return { uid: decoded.uid, email: decoded.email ?? null, emailVerified: decoded.email_verified === true };
    },

    async getUser(uid) {
      return toAppUser(await auth.getUser(uid));
    },

    async listUsers() {
      const users: AppUser[] = [];
      let pageToken: string | undefined;
      // Limite de segurança: 10 páginas de 1000 usuários
      for (let i = 0; i < 10; i++) {
        const page = await auth.listUsers(1000, pageToken);
        users.push(...page.users.map(toAppUser));
        pageToken = page.pageToken;
        if (!pageToken) break;
      }
      return users;
    },

    async setStatus(uid, status, reviewerEmail) {
      const current = await auth.getUser(uid);
      const claims = { ...(current.customClaims ?? {}) } as Record<string, unknown>;
      if (status === "pending") {
        delete claims.status;
        delete claims.reviewedAt;
        delete claims.reviewedBy;
      } else {
        claims.status = status;
        claims.reviewedAt = new Date().toISOString();
        claims.reviewedBy = reviewerEmail;
      }
      await auth.setCustomUserClaims(uid, claims);
      return toAppUser(await auth.getUser(uid));
    },
  };
}
