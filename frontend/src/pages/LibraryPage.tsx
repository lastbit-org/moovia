import { useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Bookmark, Download, Eye, LogIn, Search, Shuffle, Star, Upload } from "lucide-react";
import { MediaCard } from "../components/MediaCard";
import { EmptyState } from "../components/States";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { detailPath, plural } from "../lib/format";
import { exportLibrary, importLibrary, toSummary, useLibrary, type LibraryItem, type LibraryStatus } from "../lib/library";

type Sort = "recent" | "oldest" | "title" | "score" | "rating";
type MediaFilter = "all" | "movie" | "tv";

const SORTS: { value: Sort; label: string; watchedOnly?: boolean }[] = [
  { value: "recent", label: "Adicionados recentemente" },
  { value: "oldest", label: "Mais antigos primeiro" },
  { value: "title", label: "Título (A–Z)" },
  { value: "score", label: "Nota TMDB" },
  { value: "rating", label: "Sua nota", watchedOnly: true },
];

const collator = new Intl.Collator("pt-BR", { sensitivity: "base" });

function sortItems(items: LibraryItem[], sort: Sort) {
  const by: Record<Sort, (a: LibraryItem, b: LibraryItem) => number> = {
    recent: (a, b) => (b.watchedAt ?? b.addedAt) - (a.watchedAt ?? a.addedAt),
    oldest: (a, b) => (a.watchedAt ?? a.addedAt) - (b.watchedAt ?? b.addedAt),
    title: (a, b) => collator.compare(a.title, b.title),
    score: (a, b) => b.voteAverage - a.voteAverage,
    rating: (a, b) => (b.rating ?? 0) - (a.rating ?? 0),
  };
  return [...items].sort(by[sort]);
}

export function LibraryPage() {
  useDocumentTitle("Minha lista");
  const library = useLibrary();
  const { user, available, loading, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const [params, setParams] = useSearchParams();
  const tab: LibraryStatus = params.get("tab") === "watched" ? "watched" : "watchlist";
  const [media, setMedia] = useState<MediaFilter>("all");
  const [sort, setSort] = useState<Sort>("recent");
  const [filter, setFilter] = useState("");

  const all = useMemo(() => Object.values(library), [library]);
  const stats = useMemo(() => {
    const watched = all.filter((i) => i.status === "watched");
    const rated = watched.filter((i) => i.rating);
    const minutes = watched.reduce((sum, i) => sum + (i.mediaType === "movie" ? (i.runtime ?? 0) : 0), 0);
    return {
      watchlist: all.length - watched.length,
      watched: watched.length,
      avgRating: rated.length ? rated.reduce((s, i) => s + i.rating!, 0) / rated.length / 2 : 0,
      hours: Math.round(minutes / 60),
    };
  }, [all]);

  const items = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const list = all.filter(
      (i) => i.status === tab && (media === "all" || i.mediaType === media) && (!q || i.title.toLowerCase().includes(q)),
    );
    return sortItems(list, sort === "rating" && tab !== "watched" ? "recent" : sort);
  }, [all, tab, media, sort, filter]);

  const setTab = (t: LibraryStatus) => setParams(t === "watched" ? { tab: t } : {}, { replace: true });

  const surprise = () => {
    const pool = all.filter((i) => i.status === "watchlist" && (media === "all" || i.mediaType === media));
    if (!pool.length) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    toast.show({ message: `Que tal assistir “${pick.title}”?`, tone: "success" });
    navigate(detailPath(pick.mediaType, pick.id));
  };

  const doExport = () => {
    const blob = new Blob([exportLibrary()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `moovia-lista-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const doImport = async (file: File) => {
    try {
      const count = importLibrary(await file.text());
      toast.show({ message: `${plural(count, "título importado", "títulos importados")}.`, tone: "success" });
    } catch {
      toast.show({ message: "Arquivo inválido. Use um backup exportado pelo Moovia.", tone: "error" });
    }
  };

  const counts = { watchlist: stats.watchlist, watched: stats.watched };

  return (
    <div className="page container library">
      <header className="page__header library__header">
        <div>
          <h1 className="page__title">Minha lista</h1>
          <p className="page__subtitle">O que você quer ver e o que já viu, num lugar só.</p>
        </div>
        <div className="library__tools">
          <button type="button" className="btn btn--ghost btn--sm" onClick={surprise} disabled={!stats.watchlist} title="Escolher um título aleatório da sua lista">
            <Shuffle size={16} /> Sortear
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={doExport} disabled={!all.length} title="Baixar backup da lista">
            <Download size={16} /> <span className="hide-sm">Exportar</span>
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => fileRef.current?.click()} title="Restaurar backup">
            <Upload size={16} /> <span className="hide-sm">Importar</span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void doImport(f);
              e.target.value = "";
            }}
          />
        </div>
      </header>

      {available && !user && !loading && (
        <div className="banner">
          <LogIn size={20} />
          <p>
            <strong>Você está como visitante.</strong> Sua lista fica salva neste navegador. Entre com o Google para vinculá-la à sua conta. O que você já adicionou será mantido.
          </p>
          <button type="button" className="btn btn--primary btn--sm" onClick={login}>
            Entrar
          </button>
        </div>
      )}

      <div className="stats">
        <Stat icon={<Bookmark size={18} />} value={stats.watchlist} label="para ver" />
        <Stat icon={<Eye size={18} />} value={stats.watched} label="vistos" />
        <Stat icon={<Star size={18} />} value={stats.avgRating ? stats.avgRating.toFixed(1).replace(".", ",") : "—"} label="sua nota média" />
        {stats.hours > 0 && <Stat icon={<span aria-hidden>⏱</span>} value={stats.hours} label="horas de filme" />}
      </div>

      <div className="library__bar">
        <div className="segmented" role="tablist" aria-label="Lista">
          {(["watchlist", "watched"] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? "is-active" : ""} onClick={() => setTab(t)}>
              {t === "watchlist" ? "Quero ver" : "Já vi"} <span className="segmented__count">{counts[t]}</span>
            </button>
          ))}
        </div>
        <div className="segmented" role="tablist" aria-label="Tipo">
          {(["all", "movie", "tv"] as const).map((m) => (
            <button key={m} type="button" role="tab" aria-selected={media === m} className={media === m ? "is-active" : ""} onClick={() => setMedia(m)}>
              {m === "all" ? "Tudo" : m === "movie" ? "Filmes" : "Séries"}
            </button>
          ))}
        </div>
        <label className="input-inline">
          <Search size={16} aria-hidden />
          <input type="search" placeholder="Filtrar por título" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filtrar por título" />
        </label>
        <label className="select">
          <span className="sr-only">Ordenar</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            {SORTS.filter((s) => !s.watchedOnly || tab === "watched").map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {items.length === 0 ? (
        filter ? (
          <EmptyState title={`Nada com “${filter}” nesta lista`} />
        ) : (
          <EmptyState
            icon={tab === "watchlist" ? <Bookmark size={28} /> : <Eye size={28} />}
            title={tab === "watchlist" ? "Sua lista de “Quero ver” está vazia" : "Nenhum título marcado como visto"}
            text={
              tab === "watchlist"
                ? "Toque no ícone de marcador em qualquer pôster para guardar para depois."
                : "Marque o que já assistiu com o ícone de olho e dê sua nota."
            }
            action={
              <div className="state__actions">
                <Link to="/movies" className="btn btn--primary">
                  Explorar filmes
                </Link>
                <Link to="/tv" className="btn btn--ghost">
                  Explorar séries
                </Link>
              </div>
            }
          />
        )
      ) : (
        <div className="grid">
          {items.map((item) => (
            <MediaCard
              key={`${item.mediaType}-${item.id}`}
              item={toSummary(item)}
              mediaType={item.mediaType}
              subtitle={item.rating ? `Sua nota: ★ ${(item.rating / 2).toLocaleString("pt-BR")}` : undefined}
              showType={media === "all"}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function Stat({ icon, value, label }: { icon: React.ReactNode; value: React.ReactNode; label: string }) {
  return (
    <div className="stat">
      <span className="stat__icon">{icon}</span>
      <span className="stat__value">{value}</span>
      <span className="stat__label">{label}</span>
    </div>
  );
}
