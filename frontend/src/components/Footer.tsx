import { Link } from "react-router-dom";
import { Logo } from "./Header";

export function Footer() {
  return (
    <footer className="footer">
      <div className="container footer__inner">
        <div className="footer__brand">
          <Logo />
          <p>Descubra filmes e séries, veja onde assistir e organize o que quer ver.</p>
        </div>
        <nav className="footer__links" aria-label="Rodapé">
          <Link to="/movies">Filmes</Link>
          <Link to="/tv">Séries</Link>
          <Link to="/lists">Listas</Link>
          <Link to="/search">Buscar</Link>
          <Link to="/library">Minha lista</Link>
        </nav>
        <p className="footer__credits">
          Dados e imagens fornecidos por{" "}
          <a href="https://www.themoviedb.org" target="_blank" rel="noopener noreferrer">
            TMDB
          </a>{" "}
          e disponibilidade de streaming por{" "}
          <a href="https://www.justwatch.com" target="_blank" rel="noopener noreferrer">
            JustWatch
          </a>
          . Este produto usa a API do TMDB, mas não é endossado ou certificado pelo TMDB.
        </p>
      </div>
    </footer>
  );
}
