import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { MediaSummary, MediaType } from "../types/tmdb";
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
  const scroller = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const update = () => {
    const el = scroller.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
  };

  useEffect(update, [items, children]);

  const scroll = (dir: 1 | -1) => {
    const el = scroller.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };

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
        <div className="row__viewport">
          <button
            type="button"
            className="row__arrow row__arrow--prev"
            onClick={() => scroll(-1)}
            disabled={edges.start}
            aria-label="Rolar para a esquerda"
            tabIndex={-1}
          >
            <ChevronLeft size={22} />
          </button>
          <div className="row__track" ref={scroller} onScroll={update}>
            {loading
              ? Array.from({ length: 8 }, (_, i) => <CardSkeleton key={i} />)
              : (children ??
                items!.map((item) => (
                  <MediaCard key={`${item.media_type ?? mediaType}-${item.id}`} item={item} mediaType={mediaType} showType={showType} />
                )))}
          </div>
          <button
            type="button"
            className="row__arrow row__arrow--next"
            onClick={() => scroll(1)}
            disabled={edges.end}
            aria-label="Rolar para a direita"
            tabIndex={-1}
          >
            <ChevronRight size={22} />
          </button>
        </div>
      )}
    </section>
  );
}
