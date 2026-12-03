import { useCallback } from "react";
import { useToast } from "../context/ToastContext";
import { useAccountGate } from "./useAccountGate";
import {
  removeItem,
  restoreItem,
  setStatus,
  useLibraryItem,
  type LibraryInput,
  type LibraryStatus,
} from "../lib/library";

const LABEL: Record<LibraryStatus, string> = { watchlist: "Quero ver", watched: "Já vi" };

/**
 * Estado + ações de biblioteca de um título, com notificação e "Desfazer".
 */
export function useLibraryActions(input: LibraryInput) {
  const item = useLibraryItem(input.mediaType, input.id);
  const toast = useToast();
  const gate = useAccountGate();

  const toggle = useCallback(
    (status: LibraryStatus) => {
      if (!gate()) return;
      if (item?.status === status) {
        const removed = removeItem(input.mediaType, input.id);
        toast.show({
          message: `Removido de “${LABEL[status]}”`,
          action: removed ? { label: "Desfazer", onClick: () => restoreItem(removed) } : undefined,
        });
        return;
      }
      const previous = item;
      setStatus(input, status);
      toast.show({
        message: `${input.title} → ${LABEL[status]}`,
        tone: "success",
        action: {
          label: "Desfazer",
          onClick: () => (previous ? restoreItem(previous) : removeItem(input.mediaType, input.id)),
        },
      });
    },
    [item, input, toast, gate],
  );

  return {
    item,
    status: item?.status,
    toggleWatchlist: () => toggle("watchlist"),
    toggleWatched: () => toggle("watched"),
  };
}
