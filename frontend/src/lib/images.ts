const IMG = "https://image.tmdb.org/t/p";

export const PLACEHOLDER_POSTER = "/placeholder-poster.svg";
export const PLACEHOLDER_PROFILE = "/placeholder-profile.svg";

type PosterSize = "w92" | "w154" | "w185" | "w342" | "w500" | "w780";
type BackdropSize = "w300" | "w780" | "w1280" | "original";
type ProfileSize = "w45" | "w185" | "h632";

export function posterUrl(path: string | null | undefined, size: PosterSize = "w342") {
  return path ? `${IMG}/${size}${path}` : PLACEHOLDER_POSTER;
}

/** srcset responsivo: o navegador escolhe o menor tamanho suficiente. */
export function posterSrcSet(path: string | null | undefined) {
  if (!path) return undefined;
  return `${IMG}/w185${path} 185w, ${IMG}/w342${path} 342w, ${IMG}/w500${path} 500w`;
}

export function backdropUrl(path: string | null | undefined, size: BackdropSize = "w1280") {
  return path ? `${IMG}/${size}${path}` : "";
}

export function backdropSrcSet(path: string | null | undefined) {
  if (!path) return undefined;
  return `${IMG}/w780${path} 780w, ${IMG}/w1280${path} 1280w, ${IMG}/original${path} 1920w`;
}

export function profileUrl(path: string | null | undefined, size: ProfileSize = "w185") {
  return path ? `${IMG}/${size}${path}` : PLACEHOLDER_PROFILE;
}

export function stillUrl(path: string | null | undefined) {
  return path ? `${IMG}/w300${path}` : "";
}

export function logoUrl(path: string | null | undefined, size: "w92" | "w154" = "w92") {
  return path ? `${IMG}/${size}${path}` : "";
}

export function youtubeThumb(key: string, quality: "hqdefault" | "maxresdefault" | "mqdefault" = "hqdefault") {
  return `https://i.ytimg.com/vi/${key}/${quality}.jpg`;
}
