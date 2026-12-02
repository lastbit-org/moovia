import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { prefetchDetails } from "../api/queries";
import { profileUrl, PLACEHOLDER_PROFILE } from "../lib/images";
import { Img } from "./Img";

interface PersonCardProps {
  id: number;
  name: string;
  profilePath: string | null;
  subtitle?: string;
}

export function PersonCard({ id, name, profilePath, subtitle }: PersonCardProps) {
  const client = useQueryClient();
  return (
    <Link to={`/person/${id}`} className="person-card" onPointerEnter={() => prefetchDetails(client, "person", id)}>
      <div className="person-card__photo">
        <Img src={profileUrl(profilePath)} fallback={PLACEHOLDER_PROFILE} alt="" />
      </div>
      <p className="person-card__name">{name}</p>
      {subtitle && <p className="person-card__sub">{subtitle}</p>}
    </Link>
  );
}
