import { Play } from "lucide-react";
import { useTrailer } from "../context/TrailerContext";
import { youtubeThumb } from "../lib/images";
import { HScroller } from "./HScroller";
import type { Video } from "../types/tmdb";

const TYPE_LABEL: Record<string, string> = {
  Trailer: "Trailer",
  Teaser: "Teaser",
  Clip: "Cena",
  Featurette: "Bastidores",
  "Behind the Scenes": "Bastidores",
  Bloopers: "Erros de gravação",
  Recap: "Resumo",
};

export function Videos({ videos, title }: { videos: Video[]; title: string }) {
  const trailer = useTrailer();
  const list = videos
    .filter((v) => v.site === "YouTube")
    .sort((a, b) => Number(b.type === "Trailer") - Number(a.type === "Trailer"))
    .slice(0, 12);
  if (!list.length) return null;

  return (
    <section className="section">
      <header className="section__header">
        <h2 className="section__title">Vídeos</h2>
      </header>
      <HScroller className="videos" arrowTop="calc(min(300px, 70vw) * 0.28)" label="Vídeos">
        {list.map((v) => (
          <button key={v.id} type="button" className="video" onClick={() => trailer.open(v.key, `${title} — ${v.name}`)}>
            <span className="video__thumb">
              <img src={youtubeThumb(v.key, "mqdefault")} alt="" loading="lazy" />
              <span className="video__play">
                <Play size={20} fill="currentColor" />
              </span>
            </span>
            <span className="video__name">{v.name}</span>
            <span className="video__type">
              {TYPE_LABEL[v.type] ?? v.type}
              {v.iso_639_1 === "pt" && " · PT"}
            </span>
          </button>
        ))}
      </HScroller>
    </section>
  );
}
