import { NavLink } from "react-router-dom";
import { Bookmark, Clapperboard, Home, Search, Tv } from "lucide-react";

const ITEMS = [
  { to: "/", label: "Início", icon: Home, end: true },
  { to: "/movies", label: "Filmes", icon: Clapperboard },
  { to: "/tv", label: "Séries", icon: Tv },
  { to: "/search", label: "Buscar", icon: Search },
  { to: "/library", label: "Lista", icon: Bookmark },
];

/** Barra de navegação inferior no celular (alcance do polegar). */
export function MobileNav() {
  return (
    <nav className="mobile-nav" aria-label="Navegação principal">
      {ITEMS.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => `mobile-nav__item ${isActive ? "is-active" : ""}`}>
          <Icon size={22} aria-hidden />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
