import { useCallback } from "react";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

/**
 * Antes de uma ação de conta (marcar Quero ver / Já vi): se a conta
 * não estiver validada, explica o motivo e retorna false.
 */
export function useAccountGate() {
  const { account, canUseLibrary, login, refreshAccount } = useAuth();
  const toast = useToast();

  return useCallback((): boolean => {
    if (canUseLibrary) return true;
    switch (account) {
      case "guest":
        toast.show({ message: "Entre com sua conta para salvar títulos na sua lista.", action: { label: "Entrar", onClick: () => void login() } });
        break;
      case "checking":
        toast.show({ message: "Verificando sua conta… tente de novo em instantes." });
        break;
      case "pending":
        toast.show({ message: "Sua conta aguarda a validação de um administrador para liberar “Minha lista”." });
        break;
      case "rejected":
        toast.show({ message: "Sua conta não foi aprovada para usar “Minha lista”.", tone: "error" });
        break;
      default:
        toast.show({ message: "Não foi possível verificar sua conta.", tone: "error", action: { label: "Tentar de novo", onClick: refreshAccount } });
    }
    return false;
  }, [account, canUseLibrary, login, refreshAccount, toast]);
}
