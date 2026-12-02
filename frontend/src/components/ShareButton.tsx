import { Share2 } from "lucide-react";
import { useToast } from "../context/ToastContext";

export function ShareButton({ title, text }: { title: string; text?: string }) {
  const toast = useToast();

  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
      } catch {
        // Usuário cancelou
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast.show({ message: "Link copiado!", tone: "success" });
    } catch {
      toast.show({ message: "Não foi possível copiar o link.", tone: "error" });
    }
  };

  return (
    <button type="button" className="btn btn--glass btn--icon" onClick={share} aria-label="Compartilhar" title="Compartilhar">
      <Share2 size={18} />
    </button>
  );
}
