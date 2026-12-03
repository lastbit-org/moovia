import { Link } from "react-router-dom";
import { ListOrdered } from "lucide-react";
import { CURATED_LISTS, type CuratedList } from "../data/lists";
import { useCuratedList } from "../hooks/useCuratedList";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { posterUrl } from "../lib/images";
import { plural } from "../lib/format";

export function ListsPage() {
  useDocumentTitle("Listas");
  return (
    <div className="page container">
      <header className="page__header">
        <h1 className="page__title">Listas</h1>
        <p className="page__subtitle">Seleções para descobrir o que assistir e acompanhar quantos títulos você já viu.</p>
      </header>
      <div className="lists-grid">
        {CURATED_LISTS.map((list) => (
          <ListTile key={list.slug} list={list} />
        ))}
      </div>
    </div>
  );
}

function ListTile({ list }: { list: CuratedList }) {
  const { items, progress } = useCuratedList(list, 5);
  const pct = progress.total ? Math.round((progress.watched / progress.total) * 100) : 0;

  return (
    <Link to={`/lists/${list.slug}`} className="list-tile">
      <div className="list-tile__stack" aria-hidden>
        {Array.from({ length: 5 }, (_, i) => {
          const it = items[i];
          return (
            <div key={i} className="list-tile__poster" style={{ zIndex: 5 - i }}>
              {it?.item.poster_path ? <img src={posterUrl(it.item.poster_path, "w185")} alt="" loading="lazy" /> : <span className="skeleton" />}
            </div>
          );
        })}
      </div>
      <div className="list-tile__body">
        <p className="list-tile__eyebrow">
          <ListOrdered size={14} /> {plural(list.items.length, "título", "títulos")}
        </p>
        <h2 className="list-tile__title">{list.title}</h2>
        <p className="list-tile__desc">{list.description}</p>
        <div className="list-progress" aria-label={`Você viu ${progress.watched} de ${progress.total}`}>
          <div className="list-progress__bar">
            <span style={{ width: `${pct}%` }} />
          </div>
          <span className="list-progress__label">
            {progress.watched}/{progress.total} vistos
          </span>
        </div>
      </div>
    </Link>
  );
}
