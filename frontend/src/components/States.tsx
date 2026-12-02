import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, RotateCw, SearchX } from "lucide-react";
import { friendlyError } from "../api/client";

export function Spinner({ label = "Carregando" }: { label?: string }) {
  return (
    <div className="spinner-wrap" role="status" aria-live="polite">
      <span className="spinner" aria-hidden />
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function ErrorState({ error, onRetry, compact }: { error: unknown; onRetry?: () => void; compact?: boolean }) {
  return (
    <div className={`state ${compact ? "state--compact" : ""}`} role="alert">
      <span className="state__icon state__icon--error">
        <AlertTriangle size={compact ? 20 : 28} />
      </span>
      <div>
        <p className="state__title">Ops! Algo não carregou</p>
        <p className="state__text">{friendlyError(error)}</p>
      </div>
      {onRetry && (
        <button type="button" className="btn btn--ghost btn--sm" onClick={onRetry}>
          <RotateCw size={16} /> Tentar de novo
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon?: ReactNode;
  title: string;
  text?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="state">
      <span className="state__icon">{icon ?? <SearchX size={28} />}</span>
      <div>
        <p className="state__title">{title}</p>
        {text && <p className="state__text">{text}</p>}
      </div>
      {action}
    </div>
  );
}

export function NotFoundState({ what = "página" }: { what?: string }) {
  return (
    <div className="not-found">
      <p className="not-found__code" aria-hidden>
        404
      </p>
      <h1 className="not-found__title">Essa {what} saiu de cartaz</h1>
      <p className="not-found__text">O endereço pode estar errado ou o conteúdo foi removido.</p>
      <div className="not-found__actions">
        <Link to="/" className="btn btn--primary">
          Voltar ao início
        </Link>
        <Link to="/search" className="btn btn--ghost">
          Buscar títulos
        </Link>
      </div>
    </div>
  );
}
