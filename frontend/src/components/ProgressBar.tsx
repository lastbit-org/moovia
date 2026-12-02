import { useEffect, useState } from "react";
import { useIsFetching } from "@tanstack/react-query";

/** Barra fina no topo enquanto há requisições em andamento (real, não simulada). */
export function ProgressBar() {
  const fetching = useIsFetching() > 0;
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Atraso evita "piscar" em respostas vindas do cache
    const id = window.setTimeout(() => setVisible(fetching), fetching ? 150 : 250);
    return () => window.clearTimeout(id);
  }, [fetching]);

  return <div className={`progress ${visible ? (fetching ? "is-loading" : "is-done") : ""}`} aria-hidden />;
}
