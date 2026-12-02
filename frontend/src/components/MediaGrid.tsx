import type { MediaSummary, MediaType } from "../types/tmdb";
import { useInfiniteScroll } from "../hooks/useInfiniteScroll";
import { CardSkeleton, MediaCard } from "./MediaCard";
import { Spinner } from "./States";

interface MediaGridProps {
  items: MediaSummary[];
  mediaType: MediaType;
  showType?: boolean;
  loading?: boolean;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
}

/** Grade responsiva com rolagem infinita. */
export function MediaGrid({ items, mediaType, showType, loading, hasMore, loadingMore, onLoadMore }: MediaGridProps) {
  const sentinel = useInfiniteScroll(() => {
    if (hasMore && !loadingMore) onLoadMore?.();
  }, Boolean(hasMore && onLoadMore));

  return (
    <>
      <div className="grid">
        {loading
          ? Array.from({ length: 18 }, (_, i) => <CardSkeleton key={i} />)
          : items.map((item, i) => (
              <MediaCard
                key={`${item.media_type ?? mediaType}-${item.id}`}
                item={item}
                mediaType={mediaType}
                showType={showType}
                priority={i < 6}
              />
            ))}
      </div>
      {hasMore && (
        <div ref={sentinel} className="grid__more">
          {loadingMore ? (
            <Spinner label="Carregando mais títulos" />
          ) : (
            <button type="button" className="btn btn--ghost" onClick={onLoadMore}>
              Carregar mais
            </button>
          )}
        </div>
      )}
    </>
  );
}
