import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface HScrollerProps {
  /** Classe do trilho (define layout/gap dos itens). */
  className: string;
  children: ReactNode;
  /** Posição vertical das setas (CSS), ex.: centro do pôster. Padrão: 50%. */
  arrowTop?: string;
  size?: "md" | "sm";
  label?: string;
  role?: string;
}

const DRAG_THRESHOLD = 6;

/**
 * Trilho horizontal com setas (desktop), arrastar com o mouse e
 * deslizar nativo no touch. Um clique só navega se não houve arraste.
 */
export function HScroller({ className, children, arrowTop, size = "md", label, role }: HScrollerProps) {
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });
  const [dragging, setDragging] = useState(false);
  const drag = useRef({ active: false, moved: false, startX: 0, startLeft: 0, id: 0 });

  const update = useCallback(() => {
    const el = track.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
  }, []);

  // Recalcula quando o tamanho do trilho ou do conteúdo muda
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    for (const child of Array.from(el.children)) ro.observe(child);
    return () => ro.disconnect();
  }, [update, children]);

  const scroll = (dir: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse" || e.button !== 0 || !track.current) return;
    drag.current = { active: true, moved: false, startX: e.clientX, startLeft: track.current.scrollLeft, id: e.pointerId };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    const el = track.current;
    if (!d.active || !el) return;
    const dx = e.clientX - d.startX;
    if (!d.moved) {
      if (Math.abs(dx) < DRAG_THRESHOLD) return;
      d.moved = true;
      setDragging(true);
      el.setPointerCapture(d.id);
    }
    el.scrollLeft = d.startLeft - dx;
  };

  const endDrag = () => {
    const d = drag.current;
    if (!d.active) return;
    d.active = false;
    if (d.moved) {
      setDragging(false);
      track.current?.releasePointerCapture?.(d.id);
      // Reaplica o snap suavemente a partir da posição atual
      requestAnimationFrame(update);
    }
  };

  // Impede que o fim de um arraste dispare clique no link embaixo do cursor
  const onClickCapture = (e: React.MouseEvent) => {
    if (drag.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      drag.current.moved = false;
    }
  };

  return (
    <div className={`hscroller hscroller--${size}`} style={arrowTop ? ({ "--arrow-top": arrowTop } as React.CSSProperties) : undefined}>
      <button
        type="button"
        className="hscroller__arrow hscroller__arrow--prev"
        onClick={() => scroll(-1)}
        disabled={edges.start}
        aria-label="Ver anteriores"
        tabIndex={-1}
      >
        <ChevronLeft size={size === "sm" ? 18 : 22} />
      </button>
      <div
        ref={track}
        className={`${className} hscroller__track ${dragging ? "is-dragging" : ""} ${edges.start && edges.end ? "" : "is-scrollable"}`}
        onScroll={update}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
        onClickCapture={onClickCapture}
        onDragStart={(e) => e.preventDefault()}
        role={role ?? (label ? "region" : undefined)}
        aria-label={label}
      >
        {children}
      </div>
      <button
        type="button"
        className="hscroller__arrow hscroller__arrow--next"
        onClick={() => scroll(1)}
        disabled={edges.end}
        aria-label="Ver próximos"
        tabIndex={-1}
      >
        <ChevronRight size={size === "sm" ? 18 : 22} />
      </button>
    </div>
  );
}
