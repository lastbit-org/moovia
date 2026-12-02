// VITE_API_URL vazio no build → usa localhost (dev). Em produção o secret
// BACKEND_URL precisa estar configurado no deploy.
const BASE_URL = (import.meta.env.VITE_API_URL || "http://localhost:3001").replace(/\/$/, "");

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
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
    throw new ApiError(res.status, res.statusText || "Erro na requisição");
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
