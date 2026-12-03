// VITE_API_URL vazio no build → usa localhost (dev). Em produção o secret
// BACKEND_URL precisa estar configurado no deploy.
const BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:3001").replace(/\/$/, "");

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

// Fornecedor do token de login, registrado pelo AuthProvider
let tokenProvider: (() => Promise<string | null>) | null = null;
export function setTokenProvider(fn: typeof tokenProvider) {
  tokenProvider = fn;
}

/** Requisição autenticada (Authorization: Bearer <token do Firebase>). */
export async function apiAuth<T>(
  method: "GET" | "POST" | "PATCH" | "DELETE",
  path: string,
  options: { body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const token = await tokenProvider?.();
  if (!token) throw new ApiError(401, "Não autenticado", "UNAUTHENTICATED");

  let res: Response;
  try {
    res = await fetch(`${BASE_URL}/api${path}`, {
      method,
      signal: options.signal,
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        ...(options.body !== undefined && { "Content-Type": "application/json" }),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;
    throw new ApiError(0, "Sem conexão com o servidor");
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError(res.status, data.error ?? res.statusText, data.code);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

type Params = Record<string, string | number | undefined | null>;

export async function apiGet<T>(path: string, params: Params = {}, signal?: AbortSignal): Promise<T> {
  const url = new URL(`${BASE_URL}/api${path}`);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }

  let res: Response;
  try {
    res = await fetch(url, { signal, headers: { Accept: "application/json" } });
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;
    throw new ApiError(0, "Sem conexão com o servidor");
  }

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError(res.status, data.error ?? (res.statusText || "Erro na requisição"), data.code);
  }
  return res.json() as Promise<T>;
}

/** Mensagem amigável para exibir ao usuário a partir de qualquer erro. */
export function friendlyError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 0) return "Não foi possível conectar ao servidor. Verifique sua internet.";
    if (error.status === 404) return "Não encontramos o que você procura.";
    if (error.status === 429 || error.status === 503) return "Muitas requisições. Tente novamente em instantes.";
    if (error.status >= 500) return "O serviço está instável no momento. Tente novamente.";
  }
  return "Algo deu errado. Tente novamente.";
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 404 || error.status === 400);
}
