import { useEffect } from "react";

const APP_NAME = "Moovia";

/** Define document.title como "<título> · Moovia" enquanto o componente estiver montado. */
export function useDocumentTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} · ${APP_NAME}` : `${APP_NAME} — Filmes e séries`;
  }, [title]);
}
