import { ExternalLink, MonitorPlay } from "lucide-react";
import { logoUrl } from "../lib/images";
import type { Provider, WatchProviders as WP } from "../types/tmdb";

const GROUPS: { key: keyof Omit<WP, "region" | "link">; label: string }[] = [
  { key: "flatrate", label: "Streaming" },
  { key: "free", label: "Grátis" },
  { key: "ads", label: "Com anúncios" },
  { key: "rent", label: "Alugar" },
  { key: "buy", label: "Comprar" },
];

const REGION_LABEL: Record<string, string> = { BR: "no Brasil", US: "nos EUA", PT: "em Portugal" };

export function WatchProviders({ data }: { data: WP | null }) {
  const groups = data
    ? GROUPS.map((g) => ({ ...g, items: (data[g.key] as Provider[] | undefined) ?? [] })).filter((g) => g.items.length)
    : [];

  return (
    <section className="panel providers">
      <h2 className="panel__title">
        <MonitorPlay size={18} /> Onde assistir {data ? REGION_LABEL[data.region] : ""}
      </h2>
      {groups.length === 0 ? (
        <p className="panel__muted">Ainda não disponível em streaming, aluguel ou compra.</p>
      ) : (
        <>
          {groups.map((g) => (
            <div key={g.key} className="providers__group">
              <span className="providers__label">{g.label}</span>
              <ul className="providers__list">
                {[...g.items]
                  .sort((a, b) => (a.display_priority ?? 0) - (b.display_priority ?? 0))
                  .map((p) => (
                    <li key={p.provider_id} title={p.provider_name}>
                      {p.logo_path ? (
                        <img src={logoUrl(p.logo_path)} alt={p.provider_name} loading="lazy" width={44} height={44} />
                      ) : (
                        <span className="providers__fallback">{p.provider_name.charAt(0)}</span>
                      )}
                    </li>
                  ))}
              </ul>
            </div>
          ))}
          {data?.link && (
            <a href={data.link} target="_blank" rel="noopener noreferrer" className="panel__link">
              Ver ofertas e preços <ExternalLink size={14} />
            </a>
          )}
        </>
      )}
      <p className="panel__fineprint">Dados por JustWatch</p>
    </section>
  );
}
