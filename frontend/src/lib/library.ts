import { useCallback, useSyncExternalStore } from "react";
import type { MediaSummary, MediaType } from "../types/tmdb";

/**
 * Biblioteca pessoal (Quero ver / Já vi), salva no localStorage por usuário.
 *
 * Implementada como store externa + useSyncExternalStore: cada card assina
 * apenas o próprio item, então marcar um título não re-renderiza a página toda
 * (antes, qualquer mudança re-renderizava todos os cards via Context).
 */

export type LibraryStatus = "watchlist" | "watched";

export interface LibraryItem {
  id: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  backdropPath?: string | null;
  voteAverage: number;
  year?: string;
  genreIds?: number[];
  runtime?: number | null;
  status: LibraryStatus;
  addedAt: number;
  watchedAt?: number;
  /** Nota pessoal de 1 a 10 (exibida como 0,5 a 5 estrelas). */
  rating?: number;
}

export type LibraryInput = Omit<LibraryItem, "status" | "addedAt" | "watchedAt" | "rating">;

type Library = Record<string, LibraryItem>;

const PREFIX = "moovia_library_v2_";
const EMPTY: Library = Object.freeze({}) as Library;

export const itemKey = (mediaType: MediaType, id: number) => `${mediaType}:${id}`;

const LOCKED = "__locked__";
let owner = "guest";
let state: Library = EMPTY;
const listeners = new Set<() => void>();

function storageKey(uid: string) {
  return `${PREFIX}${uid}`;
}

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** Converte as listas da versão anterior (mooovi_watchLater_* / mooovi_watched_*). */
function migrateLegacy(uid: string): Library | null {
  const suffix = `_${uid}`;
  const wlKey = `mooovi_watchLater${suffix}`;
  const wKey = `mooovi_watched${suffix}`;
  const wl = safeParse<LegacyItem[]>(localStorage.getItem(wlKey), []);
  const w = safeParse<LegacyItem[]>(localStorage.getItem(wKey), []);
  if (!Array.isArray(wl) || !Array.isArray(w) || (wl.length === 0 && w.length === 0)) return null;

  const lib: Library = {};
  const now = Date.now();
  const convert = (item: LegacyItem, status: LibraryStatus, i: number) => {
    if (!item || typeof item.id !== "number" || (item.mediaType !== "movie" && item.mediaType !== "tv")) return;
    lib[itemKey(item.mediaType, item.id)] = {
      id: item.id,
      mediaType: item.mediaType,
      title: item.title ?? item.name ?? "",
      posterPath: item.poster_path ?? null,
      voteAverage: Number(item.vote_average) || 0,
      year: item.year ? String(item.year) : undefined,
      status,
      // Mantém a ordem original (itens antigos primeiro)
      addedAt: now - (1000 - i) * 1000,
      watchedAt: status === "watched" ? now - (1000 - i) * 1000 : undefined,
    };
  };
  wl.forEach((item, i) => convert(item, "watchlist", i));
  w.forEach((item, i) => convert(item, "watched", i));
  localStorage.removeItem(wlKey);
  localStorage.removeItem(wKey);
  return lib;
}

interface LegacyItem {
  id: number;
  mediaType: MediaType;
  title?: string;
  name?: string;
  poster_path?: string | null;
  vote_average?: number;
  year?: number;
}

function load(uid: string): Library {
  const stored = safeParse<Library | null>(localStorage.getItem(storageKey(uid)), null);
  const legacy = migrateLegacy(uid);
  if (!stored && !legacy) return EMPTY;
  const merged = { ...(legacy ?? {}), ...(stored ?? {}) };
  if (legacy) persist(uid, merged);
  return merged;
}

function persist(uid: string, lib: Library) {
  if (uid === LOCKED) return;
  try {
    localStorage.setItem(storageKey(uid), JSON.stringify(lib));
  } catch {
    // Quota cheia ou modo privado: mantém em memória
  }
}

function emit() {
  for (const l of listeners) l();
}

function commit(next: Library) {
  // Sem conta validada, as ações não fazem nada (a UI avisa o usuário)
  if (owner === LOCKED) return;
  state = next;
  persist(owner, next);
  emit();
}

/**
 * Troca o dono da biblioteca (login/logout). No login, o que o visitante
 * adicionou antes de entrar é mesclado à conta, em vez de sumir.
 */
export function setLibraryOwner(uid: string | null) {
  const next = uid ?? "guest";
  if (next === owner && state !== EMPTY) return;

  let lib = load(next);
  // O que foi salvo como visitante (antes da validação existir) vai para a conta
  if (next !== "guest") {
    const guest = load("guest");
    const guestEntries = Object.entries(guest);
    if (guestEntries.length) {
      lib = { ...lib };
      for (const [key, item] of guestEntries) {
        const existing = lib[key];
        if (!existing || item.addedAt > existing.addedAt) lib[key] = item;
      }
      persist(next, lib);
      localStorage.removeItem(storageKey("guest"));
    }
  }
  owner = next;
  state = lib;
  emit();
}

/**
 * Bloqueia a biblioteca: nada é exibido nem salvo. Usado quando o login
 * existe mas a conta ainda não foi validada por um administrador.
 */
export function lockLibrary() {
  if (owner === LOCKED) return;
  owner = LOCKED;
  state = EMPTY;
  emit();
}

// Sincroniza entre abas abertas
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === storageKey(owner)) {
      state = safeParse<Library>(e.newValue, EMPTY) ?? EMPTY;
      emit();
    }
  });
  state = load(owner);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// ---------------------------------------------------------------------------
// Ações
// ---------------------------------------------------------------------------

export function setStatus(input: LibraryInput, status: LibraryStatus) {
  const key = itemKey(input.mediaType, input.id);
  const existing = state[key];
  const now = Date.now();
  commit({
    ...state,
    [key]: {
      ...existing,
      ...input,
      status,
      addedAt: existing?.addedAt ?? now,
      watchedAt: status === "watched" ? (existing?.watchedAt ?? now) : undefined,
      rating: status === "watched" ? existing?.rating : undefined,
    },
  });
}

export function removeItem(mediaType: MediaType, id: number): LibraryItem | undefined {
  const key = itemKey(mediaType, id);
  const removed = state[key];
  if (!removed) return undefined;
  const next = { ...state };
  delete next[key];
  commit(next);
  return removed;
}

export function restoreItem(item: LibraryItem) {
  commit({ ...state, [itemKey(item.mediaType, item.id)]: item });
}

export function rateItem(mediaType: MediaType, id: number, rating: number | undefined) {
  const key = itemKey(mediaType, id);
  const existing = state[key];
  if (!existing) return;
  commit({ ...state, [key]: { ...existing, rating } });
}

export function exportLibrary(): string {
  return JSON.stringify({ version: 2, exportedAt: new Date().toISOString(), items: Object.values(state) }, null, 2);
}

/** Importa um backup. Retorna quantos itens foram adicionados/atualizados. */
export function importLibrary(json: string): number {
  const data = safeParse<{ items?: LibraryItem[] } | null>(json, null);
  if (!data || !Array.isArray(data.items)) throw new Error("Arquivo inválido");
  const next = { ...state };
  let count = 0;
  for (const item of data.items) {
    if (
      item &&
      typeof item.id === "number" &&
      (item.mediaType === "movie" || item.mediaType === "tv") &&
      (item.status === "watchlist" || item.status === "watched")
    ) {
      next[itemKey(item.mediaType, item.id)] = {
        ...item,
        title: String(item.title ?? ""),
        addedAt: Number(item.addedAt) || Date.now(),
      };
      count++;
    }
  }
  commit(next);
  return count;
}

// ---------------------------------------------------------------------------
// Hooks
// ---------------------------------------------------------------------------

export function useLibrary(): Library {
  return useSyncExternalStore(subscribe, () => state);
}

export function useLibraryItem(mediaType: MediaType, id: number): LibraryItem | undefined {
  const key = itemKey(mediaType, id);
  const getSnapshot = useCallback(() => state[key], [key]);
  return useSyncExternalStore(subscribe, getSnapshot);
}

/** Converte um item da biblioteca para o formato aceito pelos cards. */
export function toSummary(item: LibraryItem): MediaSummary {
  return {
    id: item.id,
    media_type: item.mediaType,
    title: item.title,
    poster_path: item.posterPath,
    backdrop_path: item.backdropPath,
    vote_average: item.voteAverage,
    vote_count: 0,
    release_date: item.year ? `${item.year}-01-01` : undefined,
    genre_ids: item.genreIds,
  };
}
