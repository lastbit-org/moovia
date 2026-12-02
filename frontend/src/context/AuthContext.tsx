import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { authConfigured, loadAuth } from "../lib/firebase";
import { setLibraryOwner } from "../lib/library";
import { useToast } from "./ToastContext";

export interface AuthUser {
  uid: string;
  name: string;
  email: string | null;
  photoURL: string | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  available: boolean;
  login: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(authConfigured);
  const toast = useToast();

  useEffect(() => {
    const promise = loadAuth();
    if (!promise) return;
    let unsubscribe: (() => void) | undefined;
    let cancelled = false;

    promise
      .then((m) => {
        if (cancelled) return;
        unsubscribe = m.subscribe((u) => {
          const next = u
            ? { uid: u.uid, name: u.displayName ?? "Usuário", email: u.email, photoURL: u.photoURL }
            : null;
          setLibraryOwner(next?.uid ?? null);
          setUser(next);
          setLoading(false);
        });
      })
      .catch(() => setLoading(false));

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, []);

  const login = useCallback(async () => {
    const promise = loadAuth();
    if (!promise) {
      toast.show({ message: "Login indisponível: autenticação não configurada.", tone: "error" });
      return;
    }
    try {
      const m = await promise;
      await m.login();
      toast.show({ message: "Login realizado! Sua lista agora está vinculada à sua conta.", tone: "success" });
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
      toast.show({ message: "Você saiu da sua conta." });
    } catch {
      toast.show({ message: "Erro ao sair. Tente novamente.", tone: "error" });
    }
  }, [toast]);

  const value = useMemo(
    () => ({ user, loading, available: authConfigured, login, logout }),
    [user, loading, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth deve ser usado dentro de AuthProvider");
  return ctx;
}
