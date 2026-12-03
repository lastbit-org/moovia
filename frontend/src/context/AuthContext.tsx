import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { meQuery, type AccountStatus } from "../api/account";
import { ApiError, setTokenProvider } from "../api/client";
import { authConfigured, loadAuth } from "../lib/firebase";
import { lockLibrary, setLibraryOwner } from "../lib/library";
import { useToast } from "./ToastContext";

export interface AuthUser {
  uid: string;
  name: string;
  email: string | null;
  photoURL: string | null;
}

/**
 * Situação da conta para liberar "Minha lista" e as marcações:
 * - guest: não logado (com login disponível)
 * - checking: logado, consultando o status no servidor
 * - pending / approved / rejected: definido por um administrador
 * - error: não foi possível consultar o servidor
 */
export type AccountState = "guest" | "checking" | AccountStatus | "error";

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  available: boolean;
  account: AccountState;
  isAdmin: boolean;
  /** Backend sem credenciais do Firebase Admin: validação e painel indisponíveis. */
  validationDisabled: boolean;
  /** Pode usar a biblioteca pessoal (Quero ver / Já vi / Minha lista)? */
  canUseLibrary: boolean;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  refreshAccount: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

// Com login disponível, a biblioteca começa bloqueada até a conta ser confirmada
if (authConfigured) lockLibrary();

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(authConfigured);
  const toast = useToast();
  const queryClient = useQueryClient();

  useEffect(() => {
    const promise = loadAuth();
    if (!promise) return;
    let unsubscribe: (() => void) | undefined;
    let cancelled = false;

    promise
      .then((m) => {
        if (cancelled) return;
        setTokenProvider(() => m.getToken());
        unsubscribe = m.subscribe((u) => {
          setUser(u ? { uid: u.uid, name: u.displayName ?? "Usuário", email: u.email, photoURL: u.photoURL } : null);
          setLoading(false);
        });
      })
      .catch(() => setLoading(false));

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  const me = useQuery(meQuery(user?.uid));
  // Backend sem Firebase Admin configurado: a validação fica desligada
  const validationDisabled = me.error instanceof ApiError && me.error.code === "AUTH_NOT_CONFIGURED";

  let account: AccountState;
  if (!authConfigured) account = "approved";
  else if (!user) account = "guest";
  else if (validationDisabled) account = "approved";
  else if (me.data) account = me.data.status;
  else if (me.error) account = "error";
  else account = "checking";

  const canUseLibrary = account === "approved";
  const isAdmin = Boolean(me.data?.isAdmin);

  useEffect(() => {
    if (validationDisabled) console.warn("[Moovia] Validação de usuários desativada: backend sem credenciais do Firebase Admin.");
  }, [validationDisabled]);

  // Libera ou bloqueia a biblioteca conforme a situação da conta
  useEffect(() => {
    if (!authConfigured) return;
    if (canUseLibrary && user) setLibraryOwner(user.uid);
    else lockLibrary();
  }, [canUseLibrary, user]);

  // Avisa quando a conta muda de situação (ex.: aprovada enquanto o app estava aberto)
  const previous = useRef<AccountState | null>(null);
  useEffect(() => {
    const prev = previous.current;
    previous.current = account;
    if (prev === "pending" && account === "approved") {
      toast.show({ message: "Sua conta foi aprovada! “Minha lista” já está liberada.", tone: "success", duration: 6000 });
    } else if (prev === "checking" && account === "pending") {
      toast.show({ message: "Conta criada! Um administrador precisa validá-la para liberar “Minha lista”.", duration: 6000 });
    } else if (prev === "pending" && account === "rejected") {
      toast.show({ message: "Sua conta não foi aprovada.", tone: "error" });
    }
  }, [account, toast]);

  const login = useCallback(async () => {
    const promise = loadAuth();
    if (!promise) {
      toast.show({ message: "Login indisponível: autenticação não configurada.", tone: "error" });
      return;
    }
    try {
      const m = await promise;
      await m.login();
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return;
      if (code === "auth/unauthorized-domain") {
        toast.show({
          message: `Domínio ${window.location.hostname} não autorizado no Firebase (Authentication › Settings › Authorized domains).`,
          tone: "error",
        });
        return;
      }
      if (code === "auth/popup-blocked") {
        toast.show({ message: "O navegador bloqueou a janela de login. Permita pop-ups e tente de novo.", tone: "error" });
        return;
      }
      toast.show({ message: "Não foi possível entrar. Tente novamente.", tone: "error" });
    }
  }, [toast]);

  const logout = useCallback(async () => {
    const promise = loadAuth();
    if (!promise) return;
    try {
      const m = await promise;
      await m.logout();
      queryClient.removeQueries({ queryKey: ["me"] });
      queryClient.removeQueries({ queryKey: ["admin"] });
      toast.show({ message: "Você saiu da sua conta." });
    } catch {
      toast.show({ message: "Erro ao sair. Tente novamente.", tone: "error" });
    }
  }, [toast, queryClient]);

  const refetchMe = me.refetch;
  const refreshAccount = useCallback(() => void refetchMe(), [refetchMe]);

  const value = useMemo(
    () => ({ user, loading, available: authConfigured, account, isAdmin, validationDisabled, canUseLibrary, login, logout, refreshAccount }),
    [user, loading, account, isAdmin, validationDisabled, canUseLibrary, login, logout, refreshAccount],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth deve ser usado dentro de AuthProvider");
  return ctx;
}
