import { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Loader2, Search, X } from "lucide-react";
import { searchPreviewQuery } from "../api/queries";
import { useDebounce } from "../hooks/useDebounce";
import { useHotkey } from "../hooks/useHotkey";
import { dateOf, departmentLabel, detailPath, titleOf, yearOf } from "../lib/format";
import { posterUrl, profileUrl } from "../lib/images";
import type { MediaSummary } from "../types/tmdb";

const MAX_SUGGESTIONS = 7;

/**
 * Busca com sugestões ao vivo. Atalhos: "/" ou Ctrl+K para focar,
 * ↑/↓ para navegar, Enter para abrir, Esc para fechar.
 */
export function SearchBox({ onNavigate, autoFocus }: { onNavigate?: () => void; autoFocus?: boolean }) {
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const listId = useId();

  const query = useDebounce(value.trim(), 220);
  const { data, isFetching } = useQuery(searchPreviewQuery(query));

  const suggestions = (data?.results ?? [])
    .filter((r) => r.media_type === "movie" || r.media_type === "tv" || r.media_type === "person")
    .slice(0, MAX_SUGGESTIONS);

  useHotkey(
    (e) => (e.key === "/" && !e.ctrlKey && !e.metaKey) || (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey)),
    (e) => {
      e.preventDefault();
      inputRef.current?.focus();
      inputRef.current?.select();
    },
  );

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  useEffect(() => setActive(-1), [query]);

  const finish = (path: string) => {
    navigate(path);
    setOpen(false);
    setValue("");
    inputRef.current?.blur();
    onNavigate?.();
  };

  const submit = () => {
    if (active >= 0 && suggestions[active]) {
      const s = suggestions[active];
      finish(detailPath(s.media_type as "movie", s.id));
      return;
    }
    const q = value.trim();
    if (q) finish(`/search?q=${encodeURIComponent(q)}`);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const count = suggestions.length + (query ? 1 : 0);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      setActive((a) => (a + 1 >= count ? -1 : a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a <= -1 ? count - 1 : a - 1));
    } else if (e.key === "Escape") {
      if (value) setValue("");
      else inputRef.current?.blur();
      setOpen(false);
    }
  };

  const showPanel = open && query.length >= 2;

  return (
    <div className="searchbox" ref={wrapRef}>
      <form
        role="search"
        className="searchbox__form"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Search size={18} className="searchbox__icon" aria-hidden />
        <input
          ref={inputRef}
          type="search"
          className="searchbox__input"
          placeholder="Buscar filmes, séries, pessoas…"
          value={value}
          autoFocus={autoFocus}
          onChange={(e) => {
            setValue(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
          aria-label="Buscar"
          autoComplete="off"
          enterKeyHint="search"
        />
        {isFetching && query.length >= 2 ? (
          <Loader2 size={16} className="searchbox__loading" aria-hidden />
        ) : value ? (
          <button
            type="button"
            className="searchbox__clear"
            onClick={() => {
              setValue("");
              inputRef.current?.focus();
            }}
            aria-label="Limpar busca"
          >
            <X size={16} />
          </button>
        ) : (
          <kbd className="searchbox__kbd" aria-hidden>
            /
          </kbd>
        )}
      </form>

      {showPanel && (
        <div className="searchbox__panel">
          <ul id={listId} role="listbox" className="searchbox__list" aria-label="Sugestões">
            {suggestions.map((s, i) => (
              <Suggestion
                key={`${s.media_type}-${s.id}`}
                id={`${listId}-${i}`}
                item={s}
                active={i === active}
                onSelect={() => finish(detailPath(s.media_type as "movie", s.id))}
                onHover={() => setActive(i)}
              />
            ))}
            {!isFetching && data && suggestions.length === 0 && (
              <li className="searchbox__empty">Nada encontrado para “{query}”</li>
            )}
            <li
              id={`${listId}-${suggestions.length}`}
              role="option"
              aria-selected={active === suggestions.length}
              className={`searchbox__all ${active === suggestions.length ? "is-active" : ""}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => finish(`/search?q=${encodeURIComponent(query)}`)}
            >
              Ver todos os resultados para “{query}” <ArrowRight size={16} />
            </li>
          </ul>
        </div>
      )}
    </div>
  );
}

function Suggestion({
  id,
  item,
  active,
  onSelect,
  onHover,
}: {
  id: string;
  item: MediaSummary;
  active: boolean;
  onSelect: () => void;
  onHover: () => void;
}) {
  const isPerson = item.media_type === "person";
  const img = isPerson ? profileUrl(item.profile_path, "w45") : posterUrl(item.poster_path, "w92");
  const meta = isPerson
    ? departmentLabel(item.known_for_department) || "Pessoa"
    : [item.media_type === "movie" ? "Filme" : "Série", yearOf(dateOf(item))].filter(Boolean).join(" · ");

  return (
    <li
      id={id}
      role="option"
      aria-selected={active}
      className={`suggestion ${active ? "is-active" : ""}`}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onSelect}
      onMouseEnter={onHover}
    >
      <img src={img} alt="" className={`suggestion__img ${isPerson ? "is-round" : ""}`} loading="lazy" />
      <span className="suggestion__text">
        <span className="suggestion__title">{titleOf(item)}</span>
        <span className="suggestion__meta">{meta}</span>
      </span>
    </li>
  );
}
