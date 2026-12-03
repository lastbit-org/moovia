import { queryOptions } from "@tanstack/react-query";
import { ApiError, apiAuth } from "./client";

export type AccountStatus = "pending" | "approved" | "rejected";

export interface Me {
  uid: string;
  email: string | null;
  status: AccountStatus;
  isAdmin: boolean;
}

export interface AdminUser {
  uid: string;
  email: string | null;
  name: string | null;
  photoURL: string | null;
  createdAt: string | null;
  lastSignInAt: string | null;
  disabled: boolean;
  status: AccountStatus;
  isAdmin: boolean;
  reviewedAt: string | null;
  reviewedBy: string | null;
}

export interface AdminUsersResponse {
  users: AdminUser[];
  counts: Record<AccountStatus | "total", number>;
}

export const meQuery = (uid: string | undefined) =>
  queryOptions({
    queryKey: ["me", uid],
    queryFn: ({ signal }) => apiAuth<Me>("GET", "/me", { signal }),
    enabled: Boolean(uid),
    // Curto: ao voltar para a aba, o usuário vê na hora se foi aprovado
    staleTime: 5_000,
    refetchOnWindowFocus: true,
    // Enquanto pendente, confere de tempos em tempos se já foi aprovado
    refetchInterval: (q) => (q.state.data?.status === "pending" ? 60_000 : false),
    // Erros 4xx (sem login, validação desativada) não melhoram tentando de novo
    retry: (count, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 2,
  });

export const adminUsersQuery = () =>
  queryOptions({
    queryKey: ["admin", "users"],
    queryFn: ({ signal }) => apiAuth<AdminUsersResponse>("GET", "/admin/users", { signal }),
    staleTime: 15_000,
    refetchOnWindowFocus: true,
  });

export function updateUserStatus(uid: string, status: AccountStatus) {
  return apiAuth<AdminUser>("PATCH", `/admin/users/${encodeURIComponent(uid)}`, { body: { status } });
}
