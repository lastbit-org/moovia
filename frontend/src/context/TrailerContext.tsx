import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";

interface TrailerState {
  videoKey: string;
  title: string;
}

interface TrailerContextValue {
  open: (videoKey: string, title: string) => void;
}

const TrailerContext = createContext<TrailerContextValue | null>(null);

/**
 * Modal único de trailer para o app inteiro. O iframe do YouTube só é
 * criado quando o usuário pede (antes ele carregava em toda página de detalhe,
 * baixando ~1MB de scripts do YouTube sem necessidade).
 */
export function TrailerProvider({ children }: { children: ReactNode }) {
  const [trailer, setTrailer] = useState<TrailerState | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);

  const open = useCallback((videoKey: string, title: string) => {
    lastFocus.current = document.activeElement as HTMLElement;
    setTrailer({ videoKey, title });
  }, []);

  const close = useCallback(() => setTrailer(null), []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (trailer && !dialog.open) dialog.showModal();
    if (!trailer && dialog.open) {
      dialog.close();
      lastFocus.current?.focus();
    }
  }, [trailer]);

  const value = useMemo(() => ({ open }), [open]);

  return (
    <TrailerContext.Provider value={value}>
      {children}
      <dialog
        ref={dialogRef}
        className="trailer-modal"
        onClose={close}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
        aria-label={trailer ? `Trailer de ${trailer.title}` : "Trailer"}
      >
        {trailer && (
          <div className="trailer-modal__content">
            <div className="trailer-modal__header">
              <p className="trailer-modal__title">{trailer.title}</p>
              <button type="button" className="icon-btn" onClick={close} aria-label="Fechar trailer" autoFocus>
                <X size={20} />
              </button>
            </div>
            <div className="trailer-modal__frame">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${trailer.videoKey}?autoplay=1&rel=0&modestbranding=1`}
                title={`Trailer de ${trailer.title}`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        )}
      </dialog>
    </TrailerContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTrailer() {
  const ctx = useContext(TrailerContext);
  if (!ctx) throw new Error("useTrailer deve ser usado dentro de TrailerProvider");
  return ctx;
}
