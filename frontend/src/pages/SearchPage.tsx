import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Clock, Search, TrendingUp, X } from "lucide-react";
import { searchInfinite, trendingQuery, type SearchType } from "../api/queries";
import { MediaGrid } from "../components/MediaGrid";
import { PersonCard } from "../components/PersonCard";
import { EmptyState, ErrorState, Spinner } from "../components/States";
import { useDebounce } from "../hooks/useDebounce";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useInfiniteScroll } from "../hooks/useInfiniteScroll";
import { departmentLabel, detailPath, titleOf } from "../lib/format";
import { flattenPages } from "../lib/pages";

const TABS: { value: SearchType; label: string }[] = [
  { value: "multi", label: "Tudo" },
  { value: "movie", label: "Filmes" },
  { value: "tv", label: "Séries" },
  { value: "person", label: "Pessoas" },
];

const RECENT_KEY = "moovia_recent_searches";
const RECENT_MAX = 8;

function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((s) => typeof s === "string").slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}

export function SearchPage() {
  const [params, setParams] = useSearchParams();
  const urlQuery = (params.get("q") ?? "").trim();
  const typeParam = params.get("type");
  const type: SearchType = TABS.some((t) => t.value === typeParam) ? (typeParam as SearchType) : "multi";

  const [input, setInput] = useState(urlQuery);
  const [recent, setRecent] = useState(readRecent);
  const debounced = useDebounce(input.trim(), 350);

  useDocumentTitle(urlQuery ? `Busca: ${urlQuery}` : "Buscar");

  // Valor que esta página escreveu na URL: distingue mudanças externas
  // (busca pelo cabeçalho, voltar no navegador) das feitas pela digitação.
  const pushed = useRef(urlQuery);

  // Mantém o campo sincronizado quando a URL muda por fora
  useEffect(() => {
    if (urlQuery !== pushed.current) {
      pushed.current = urlQuery;
      setInput(urlQuery);
    }
  }, [urlQuery]);

  // Busca enquanto digita, atualizando a URL sem poluir o histórico
  useEffect(() => {
    if (debounced === urlQuery) return;
    pushed.current = debounced;
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (debounced) next.set("q", debounced);
        else next.delete("q");
        return next;
      },
      { replace: true },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  // Salva no histórico de buscas recentes
  useEffect(() => {
    if (urlQuery.length < 2) return;
    const id = window.setTimeout(() => {
      setRecent((prev) => {
        const next = [urlQuery, ...prev.filter((q) => q.toLowerCase() !== urlQuery.toLowerCase())].slice(0, RECENT_MAX);
        localStorage.setItem(RECENT_KEY, JSON.stringify(next));
        return next;
      });
    }, 1200);
    return () => window.clearTimeout(id);
  }, [urlQuery]);

  const setType = (t: SearchType) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (t === "multi") next.delete("type");
        else next.set("type", t);
        return next;
      },
      { replace: true },
    );

  const clearRecent = () => {
    localStorage.removeItem(RECENT_KEY);
    setRecent([]);
  };

  return (
    <div className="page container search-page">
      <header className="page__header">
        <h1 className="page__title">Buscar</h1>
      </header>

      <form
        role="search"
        className="search-hero"
        onSubmit={(e) => {
          e.preventDefault();
          setParams((prev) => {
            const next = new URLSearchParams(prev);
            if (input.trim()) next.set("q", input.trim());
            return next;
          });
        }}
      >
        <Search size={22} aria-hidden />
        <input
          type="search"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Digite um filme, série ou pessoa"
          aria-label="Buscar"
          autoFocus
          enterKeyHint="search"
          maxLength={100}
        />
        {input && (
          <button type="button" className="icon-btn" onClick={() => setInput("")} aria-label="Limpar busca">
            <X size={18} />
          </button>
        )}
      </form>

      <div className="segmented search-page__tabs" role="tablist" aria-label="Tipo de resultado">
        {TABS.map((t) => (
          <button key={t.value} type="button" role="tab" aria-selected={type === t.value} className={type === t.value ? "is-active" : ""} onClick={() => setType(t.value)}>
            {t.label}
          </button>
        ))}
      </div>

      {urlQuery ? (
        <Results query={urlQuery} type={type} />
      ) : (
        <Discover recent={recent} onPick={setInput} onClear={clearRecent} />
      )}
    </div>
  );
}

function Results({ query, type }: { query: string; type: SearchType }) {
  const q = useInfiniteQuery(searchInfinite(query, type));
  const all = useMemo(() => flattenPages(q.data?.pages), [q.data]);

  // "Tudo" mistura tipos: separa pessoas para exibir em formato próprio
  const media = all.filter((r) => (type === "multi" ? r.media_type === "movie" || r.media_type === "tv" : type !== "person"));
  const people = all.filter((r) => (type === "multi" ? r.media_type === "person" : type === "person"));
  const total = q.data?.pages[0]?.total_results ?? 0;

  const sentinel = useInfiniteScroll(() => {
    if (q.hasNextPage && !q.isFetchingNextPage) void q.fetchNextPage();
  }, Boolean(q.hasNextPage) && type === "person");

  if (q.isPending) return <Spinner label="Buscando" />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!all.length) {
    return <EmptyState title={`Nada encontrado para “${query}”`} text="Confira a grafia ou tente outro termo. Dica: buscar pelo título original também funciona." />;
  }

  return (
    <div className="search-results">
      <p className="search-results__count">
        {total.toLocaleString("pt-BR")} resultado{total === 1 ? "" : "s"} para <strong>“{query}”</strong>
      </p>

      {people.length > 0 && (
        <section className="section">
          {type === "multi" && <h2 className="section__title">Pessoas</h2>}
          <div className="people-grid">
            {(type === "multi" ? people.slice(0, 6) : people).map((p) => (
              <PersonCard
                key={p.id}
                id={p.id}
                name={titleOf(p)}
                profilePath={p.profile_path ?? null}
                subtitle={departmentLabel(p.known_for_department) || p.known_for?.map(titleOf).slice(0, 2).join(", ")}
              />
            ))}
          </div>
          {type === "person" && q.hasNextPage && <div ref={sentinel} className="grid__more">{q.isFetchingNextPage && <Spinner />}</div>}
        </section>
      )}

      {media.length > 0 && type !== "person" && (
        <section className="section">
          {type === "multi" && people.length > 0 && <h2 className="section__title">Filmes e séries</h2>}
          <MediaGrid
            items={media}
            mediaType={type === "tv" ? "tv" : "movie"}
            showType={type === "multi"}
            hasMore={q.hasNextPage}
            loadingMore={q.isFetchingNextPage}
            onLoadMore={() => q.fetchNextPage()}
          />
        </section>
      )}
    </div>
  );
}

function Discover({ recent, onPick, onClear }: { recent: string[]; onPick: (q: string) => void; onClear: () => void }) {
  const trending = useQuery(trendingQuery("all", "day"));
  const items = (trending.data?.results ?? []).filter((i) => i.media_type !== "person").slice(0, 10);

  return (
    <div className="search-discover">
      {recent.length > 0 && (
        <section className="section">
          <header className="section__header">
            <h2 className="section__title">
              <Clock size={18} /> Buscas recentes
            </h2>
            <button type="button" className="btn btn--ghost btn--sm" onClick={onClear}>
              Limpar
            </button>
          </header>
          <div className="chips">
            {recent.map((q) => (
              <button key={q} type="button" className="chip" onClick={() => onPick(q)}>
                {q}
              </button>
            ))}
          </div>
        </section>
      )}
      <section className="section">
        <header className="section__header">
          <h2 className="section__title">
            <TrendingUp size={18} /> Em alta agora
          </h2>
        </header>
        <ol className="trending-list">
          {items.map((item, i) => (
            <li key={`${item.media_type}-${item.id}`}>
              <Link to={detailPath(item.media_type as "movie", item.id)} className="trending-list__item">
                <span className="trending-list__rank">{i + 1}</span>
                <span className="trending-list__title">{titleOf(item)}</span>
                <span className="trending-list__type">{item.media_type === "movie" ? "Filme" : "Série"}</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
