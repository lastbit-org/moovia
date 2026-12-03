import { Clock, LogIn, RotateCw, ShieldX } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { Spinner } from "./States";

/** Tela exibida em "Minha lista" quando a conta não está liberada. */
export function AccountGate() {
  const { account, user, login, refreshAccount } = useAuth();

  if (account === "checking") return <Spinner label="Verificando sua conta" />;

  const content = {
    guest: {
      icon: <LogIn size={28} />,
      title: "Entre para usar sua lista",
      text: "Faça login com sua conta Google para guardar o que quer ver e marcar o que já viu. Novas contas passam por uma validação rápida.",
      action: (
        <button type="button" className="btn btn--primary" onClick={login}>
          <LogIn size={18} /> Entrar com Google
        </button>
      ),
    },
    pending: {
      icon: <Clock size={28} />,
      title: "Sua conta está aguardando validação",
      text: (
        <>
          Recebemos seu cadastro{user?.email ? <> (<strong>{user.email}</strong>)</> : null}. Assim que um administrador validar sua conta, “Minha lista” e as
          marcações serão liberadas automaticamente. Enquanto isso, você pode explorar o catálogo à vontade.
        </>
      ),
      action: (
        <button type="button" className="btn btn--ghost" onClick={refreshAccount}>
          <RotateCw size={16} /> Verificar agora
        </button>
      ),
    },
    rejected: {
      icon: <ShieldX size={28} />,
      title: "Sua conta não foi aprovada",
      text: "Um administrador não aprovou o acesso a “Minha lista” para esta conta. O catálogo continua disponível.",
      action: null,
    },
    error: {
      icon: <ShieldX size={28} />,
      title: "Não foi possível verificar sua conta",
      text: "Verifique sua conexão e tente novamente.",
      action: (
        <button type="button" className="btn btn--ghost" onClick={refreshAccount}>
          <RotateCw size={16} /> Tentar de novo
        </button>
      ),
    },
  }[account as "guest" | "pending" | "rejected" | "error"];

  if (!content) return null;

  return (
    <div className={`gate gate--${account}`}>
      <span className="gate__icon">{content.icon}</span>
      <h2 className="gate__title">{content.title}</h2>
      <p className="gate__text">{content.text}</p>
      {content.action}
    </div>
  );
}
