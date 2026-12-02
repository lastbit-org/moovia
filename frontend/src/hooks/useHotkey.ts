import { useEffect, useRef } from "react";

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  if (!el) return false;
  return el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
}

/** Atalho global de teclado, ignorado quando o usuário está digitando. */
export function useHotkey(match: (e: KeyboardEvent) => boolean, handler: (e: KeyboardEvent) => void) {
  const ref = useRef({ match, handler });
  useEffect(() => {
    ref.current = { match, handler };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) && !(e.ctrlKey || e.metaKey)) return;
      if (ref.current.match(e)) ref.current.handler(e);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
