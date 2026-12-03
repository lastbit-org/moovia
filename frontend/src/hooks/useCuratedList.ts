import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import { batchQuery } from "../api/queries";
import type { CuratedList } from "../data/lists";
import { itemKey, useLibrary } from "../lib/library";
import type { MediaSummary } from "../types/tmdb";

const CHUNK = 20;

export interface RankedItem {
  rank: number;
  item: MediaSummary;
  /** false quando a TMDB não retornou o título (usa o título de reserva). */
  found: boolean;
  originalTitle?: string;
}

/**
 * Carrega os títulos de uma lista curada (uma única requisição em lote)
 * e cruza com a biblioteca do usuário para calcular o progresso.
 */
export function useCuratedList(list: CuratedList | undefined, limit?: number) {
  // Blocos de 20: os primeiros aparecem logo, o resto chega em seguida.
  // O 1º bloco é o mesmo da fileira do Início, então o cache é compartilhado.
  const chunks = useMemo(() => {
    const ids = (list?.items ?? []).slice(0, limit).map((i) => i.id);
    const out: number[][] = [];
    for (let i = 0; i < ids.length; i += CHUNK) out.push(ids.slice(i, i + CHUNK));
    return out;
  }, [list, limit]);

  const queries = useQueries({ queries: chunks.map((ids) => batchQuery(list?.mediaType ?? "movie", ids)) });
  const library = useLibrary();

  // Só exibe blocos contíguos a partir do início, para a ordem nunca "pular"
  let loadedChunks = 0;
  while (loadedChunks < queries.length && queries[loadedChunks].data) loadedChunks++;
  const loadedKey = queries.map((q) => q.dataUpdatedAt).join(",");
  const error = queries.find((q) => q.error)?.error ?? null;

  const items = useMemo<RankedItem[]>(() => {
    if (!list || loadedChunks === 0) return [];
    const byId = new Map(queries.slice(0, loadedChunks).flatMap((q) => q.data!.results).map((r) => [r.id, r]));
    return list.items.slice(0, Math.min(loadedChunks * CHUNK, limit ?? Infinity)).map((entry, i) => {
      const data = byId.get(entry.id);
      return {
        rank: i + 1,
        found: Boolean(data),
        originalTitle: entry.originalTitle,
        item: data ?? {
          id: entry.id,
          media_type: list.mediaType,
          title: entry.title,
          poster_path: null,
          vote_average: 0,
          vote_count: 0,
        },
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, loadedChunks, loadedKey, limit]);

  const progress = useMemo(() => {
    if (!list) return { watched: 0, watchlist: 0, total: 0 };
    let watched = 0;
    let watchlist = 0;
    for (const entry of list.items) {
      const status = library[itemKey(list.mediaType, entry.id)]?.status;
      if (status === "watched") watched++;
      else if (status === "watchlist") watchlist++;
    }
    return { watched, watchlist, total: list.items.length };
  }, [list, library]);

  return {
    items,
    progress,
    isPending: chunks.length > 0 && loadedChunks === 0 && !error,
    loadingMore: loadedChunks > 0 && loadedChunks < chunks.length,
    error,
    refetch: () => queries.forEach((q) => q.error && q.refetch()),
  };
}
