import type { MediaSummary, MediaType, Video } from "../types/tmdb";

/** Ano a partir de "YYYY-MM-DD" sem passar por Date (evita erro de fuso). */
export function yearOf(date?: string | null): string {
  return date && date.length >= 4 ? date.slice(0, 4) : "";
}

/** "2024-05-01" → "1 de mai. de 2024", sem deslocamento de fuso horário. */
export function formatDate(date?: string | null, style: "long" | "short" = "long"): string {
  if (!date) return "";
  const [y, m, d] = date.split("-").map(Number);
  if (!y || !m || !d) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "numeric",
    month: style === "long" ? "long" : "short",
    year: "numeric",
  }).format(new Date(y, m - 1, d));
}

export function formatRuntime(minutes?: number | null): string {
  if (!minutes) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m}min`;
  return m ? `${h}h ${m}min` : `${h}h`;
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
export function formatMoney(value?: number): string {
  return value ? usd.format(value) : "";
}

export function formatCount(value: number): string {
  return new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

export function ageFrom(birthday: string, until?: string | null): number {
  const [by, bm, bd] = birthday.split("-").map(Number);
  const end = until ? until.split("-").map(Number) : null;
  const now = new Date();
  const [ey, em, ed] = end ?? [now.getFullYear(), now.getMonth() + 1, now.getDate()];
  let age = ey - by;
  if (em < bm || (em === bm && ed < bd)) age--;
  return age;
}

/** Diferença em dias entre hoje e uma data "YYYY-MM-DD" (positivo = futuro). */
export function daysUntil(date?: string | null): number | null {
  if (!date) return null;
  const [y, m, d] = date.split("-").map(Number);
  if (!y || !m || !d) return null;
  const target = new Date(y, m - 1, d).getTime();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target - today.getTime()) / 86_400_000);
}

export function titleOf(item: { title?: string; name?: string }): string {
  return item.title ?? item.name ?? "";
}

export function dateOf(item: MediaSummary): string {
  return item.release_date ?? item.first_air_date ?? "";
}

export function mediaTypeOf(item: MediaSummary, fallback: MediaType): MediaType {
  if (item.media_type === "movie" || item.media_type === "tv") return item.media_type;
  return fallback;
}

export function detailPath(media: MediaType | "person", id: number): string {
  if (media === "movie") return `/movies/${id}`;
  if (media === "tv") return `/tv/${id}`;
  return `/person/${id}`;
}

/** Nota da TMDB (0–10) em uma cor semântica. */
export function scoreTone(score: number): "high" | "mid" | "low" | "none" {
  if (!score) return "none";
  if (score >= 7) return "high";
  if (score >= 5.5) return "mid";
  return "low";
}

/** Escolhe o melhor trailer: oficial > Trailer > Teaser, preferindo pt. */
export function pickTrailer(videos: Video[] = []): Video | undefined {
  const yt = videos.filter((v) => v.site === "YouTube");
  const score = (v: Video) =>
    (v.type === "Trailer" ? 4 : v.type === "Teaser" ? 2 : 0) +
    (v.official ? 2 : 0) +
    (v.iso_639_1 === "pt" ? 1 : 0);
  return [...yt].sort((a, b) => score(b) - score(a))[0];
}

const LANGUAGES = new Intl.DisplayNames(["pt-BR"], { type: "language" });
export function languageName(code?: string): string {
  if (!code) return "";
  try {
    const name = LANGUAGES.of(code) ?? code;
    return name.charAt(0).toUpperCase() + name.slice(1);
  } catch {
    return code;
  }
}

const STATUS: Record<string, string> = {
  Released: "Lançado",
  "Post Production": "Pós-produção",
  "In Production": "Em produção",
  Planned: "Planejado",
  Rumored: "Rumor",
  Canceled: "Cancelado",
  "Returning Series": "Em exibição",
  Ended: "Finalizada",
  Pilot: "Piloto",
};
export function statusLabel(status?: string): string {
  return status ? (STATUS[status] ?? status) : "";
}

const JOBS: Record<string, string> = {
  Director: "Direção",
  Creator: "Criação",
  Screenplay: "Roteiro",
  Writer: "Roteiro",
  Novel: "Livro",
  Story: "História",
  "Original Music Composer": "Trilha sonora",
  "Director of Photography": "Fotografia",
  "Executive Producer": "Produção executiva",
  Producer: "Produção",
  Editor: "Montagem",
};
export function jobLabel(job?: string): string {
  return job ? (JOBS[job] ?? job) : "";
}

const DEPARTMENTS: Record<string, string> = {
  Acting: "Atuação",
  Directing: "Direção",
  Writing: "Roteiro",
  Production: "Produção",
  Sound: "Som",
  Camera: "Fotografia",
  Editing: "Montagem",
  Art: "Arte",
  "Costume & Make-Up": "Figurino e maquiagem",
  "Visual Effects": "Efeitos visuais",
  Crew: "Equipe",
  Lighting: "Iluminação",
  Creator: "Criação",
};
export function departmentLabel(dep?: string | null): string {
  return dep ? (DEPARTMENTS[dep] ?? dep) : "";
}

export function plural(n: number, one: string, many: string): string {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`;
}

const rtf = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });

/** "há 2 horas", "ontem", "há 3 meses" a partir de uma data ISO. */
export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return "—";
  const diff = (new Date(iso).getTime() - Date.now()) / 1000;
  const abs = Math.abs(diff);
  if (abs < 60) return "agora";
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), "day");
  if (abs < 86400 * 365) return rtf.format(Math.round(diff / (86400 * 30)), "month");
  return rtf.format(Math.round(diff / (86400 * 365)), "year");
}

export function fullDateTime(iso: string | null | undefined): string {
  return iso ? new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "";
}
