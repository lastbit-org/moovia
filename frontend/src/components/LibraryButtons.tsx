import { Bookmark, BookmarkCheck, Check, Eye } from "lucide-react";
import { useLibraryActions } from "../hooks/useLibraryActions";
import { rateItem, type LibraryInput } from "../lib/library";
import { StarRating } from "./StarRating";

/** Botões "Quero ver" / "Já vi" + nota pessoal, para hero e detalhes. */
export function LibraryButtons({ input, withRating }: { input: LibraryInput; withRating?: boolean }) {
  const { item, status, toggleWatchlist, toggleWatched } = useLibraryActions(input);

  return (
    <>
      <button
        type="button"
        className={`btn btn--glass ${status === "watchlist" ? "is-active" : ""}`}
        onClick={toggleWatchlist}
        aria-pressed={status === "watchlist"}
      >
        {status === "watchlist" ? <BookmarkCheck size={18} /> : <Bookmark size={18} />}
        <span>{status === "watchlist" ? "Na lista" : "Quero ver"}</span>
      </button>
      <button
        type="button"
        className={`btn btn--glass ${status === "watched" ? "is-active" : ""}`}
        onClick={toggleWatched}
        aria-pressed={status === "watched"}
      >
        {status === "watched" ? <Check size={18} strokeWidth={3} /> : <Eye size={18} />}
        <span>{status === "watched" ? "Visto" : "Já vi"}</span>
      </button>
      {withRating && status === "watched" && (
        <div className="your-rating">
          <span className="your-rating__label">Sua nota</span>
          <StarRating value={item?.rating} onChange={(v) => rateItem(input.mediaType, input.id, v)} />
        </div>
      )}
    </>
  );
}
