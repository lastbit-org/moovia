import { NotFoundState } from "../components/States";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

export function NotFoundPage() {
  useDocumentTitle("Página não encontrada");
  return <NotFoundState />;
}
