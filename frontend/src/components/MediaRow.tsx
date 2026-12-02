import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import type { MediaSummary, MediaType } from "../types/tmdb";
import { HScroller } from "./HScroller";
import { CardSkeleton, MediaCard } from "./MediaCard";
import { ErrorState } from "./States";

interface MediaRowProps {
  title: ReactNode;
  items?: MediaSummary[];
  mediaType: MediaType;
  loading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  seeAllHref?: string;
  showType?: boolean;
  actions?: ReactNode;
  /** Renderização customizada de itens (ex.: pessoas). */
  children?: ReactNode;
}

/** Fileira horizontal com rolagem por scroll-snap e setas no desktop. */
export function MediaRow({
  title,
  items,
  mediaType,
  loading,
  error,
  onRetry,
  seeAllHref,
  showType,
  actions,
  children,
}: MediaRowProps) {
  if (!loading && !error && !children && (!items || items.length === 0)) return null;

  return (
    <section className="row">
      <header className="row__header">
        <h2 className="row__title">{title}</h2>
        <div className="row__tools">
          {actions}
          {seeAllHref && (
            <Link to={seeAllHref} className="row__see-all">
              Ver tudo <ChevronRight size={16} />
            </Link>
          )}
        </div>
      </header>
      {error ? (
        <ErrorState error={error} onRetry={onRetry} compact />
      ) : (
        <HScroller className="row__track" arrowTop="calc(var(--card-w) * 0.75)">
          {loading
            ? Array.from({ length: 8 }, (_, i) => <CardSkeleton key={i} />)
            : (children ??
              items!.map((item) => (
                <MediaCard key={`${item.media_type ?? mediaType}-${item.id}`} item={item} mediaType={mediaType} showType={showType} />
              )))}
        </HScroller>
      )}
    </section>
  );
}
