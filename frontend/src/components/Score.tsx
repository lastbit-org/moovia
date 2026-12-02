import { Star } from "lucide-react";
import { scoreTone } from "../lib/format";

/** Nota compacta (estrela + número) usada nos cards. */
export function ScoreBadge({ value, className = "" }: { value: number; className?: string }) {
  if (!value) return null;
  return (
    <span className={`score-badge score--${scoreTone(value)} ${className}`} aria-label={`Nota ${value.toFixed(1)} de 10`}>
      <Star size={12} fill="currentColor" strokeWidth={0} aria-hidden />
      {value.toFixed(1)}
    </span>
  );
}

/** Anel de progresso com a nota em %, usado nas páginas de detalhe. */
export function ScoreRing({ value, votes, size = 56 }: { value: number; votes?: number; size?: number }) {
  const pct = Math.round(value * 10);
  const r = 22;
  const c = 2 * Math.PI * r;
  const tone = scoreTone(value);
  return (
    <div className={`score-ring score--${tone}`} style={{ width: size, height: size }} title={votes ? `${votes.toLocaleString("pt-BR")} votos` : undefined}>
      <svg viewBox="0 0 50 50" aria-hidden>
        <circle cx="25" cy="25" r={r} className="score-ring__track" />
        <circle
          cx="25"
          cy="25"
          r={r}
          className="score-ring__bar"
          strokeDasharray={c}
          strokeDashoffset={c - (pct / 100) * c}
        />
      </svg>
      <span className="score-ring__value" aria-label={`Nota ${pct}%`}>
        {value ? pct : "—"}
        {value ? <small>%</small> : null}
      </span>
    </div>
  );
}
