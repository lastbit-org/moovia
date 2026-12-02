/** Remove duplicados entre páginas (a TMDB às vezes repete itens). */
export function flattenPages<T extends { id: number; media_type?: string }>(pages?: { results: T[] }[]): T[] {
  if (!pages) return [];
  const seen = new Set<string>();
  const out: T[] = [];
  for (const page of pages) {
    for (const item of page.results) {
      const key = `${item.media_type ?? ""}-${item.id}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push(item);
      }
    }
  }
  return out;
}
