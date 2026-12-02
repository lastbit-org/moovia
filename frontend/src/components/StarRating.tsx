import { useState } from "react";
import { Star } from "lucide-react";

interface StarRatingProps {
  /** Nota de 1 a 10 (cada estrela vale 2, meia estrela vale 1). */
  value?: number;
  onChange?: (value: number | undefined) => void;
  size?: number;
  readOnly?: boolean;
}

export function StarRating({ value, onChange, size = 20, readOnly }: StarRatingProps) {
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? value ?? 0;

  if (readOnly) {
    if (!value) return null;
    return (
      <span className="stars stars--readonly" aria-label={`Sua nota: ${value / 2} de 5`}>
        {[1, 2, 3, 4, 5].map((i) => (
          <StarIcon key={i} fill={Math.max(0, Math.min(1, (value - (i - 1) * 2) / 2))} size={size} />
        ))}
      </span>
    );
  }

  return (
    <div className="stars" role="radiogroup" aria-label="Sua nota" onMouseLeave={() => setHover(null)}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className="stars__slot" style={{ width: size, height: size }}>
          <StarIcon fill={Math.max(0, Math.min(1, (shown - (i - 1) * 2) / 2))} size={size} />
          {/* Duas metades clicáveis por estrela: meia estrela = 1 ponto */}
          {[i * 2 - 1, i * 2].map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={value === v}
              aria-label={`${v / 2} estrela${v === 2 ? "" : "s"}`}
              className={`stars__hit stars__hit--${v % 2 ? "left" : "right"}`}
              onMouseEnter={() => setHover(v)}
              onFocus={() => setHover(v)}
              onBlur={() => setHover(null)}
              onClick={() => onChange?.(value === v ? undefined : v)}
            />
          ))}
        </span>
      ))}
    </div>
  );
}

function StarIcon({ fill, size }: { fill: number; size: number }) {
  return (
    <span className="star" style={{ width: size, height: size }}>
      <Star size={size} className="star__empty" strokeWidth={1.5} />
      <span className="star__fill" style={{ width: `${fill * 100}%` }}>
        <Star size={size} fill="currentColor" strokeWidth={1.5} />
      </span>
    </span>
  );
}
