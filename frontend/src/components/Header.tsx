import { useEffect, useId, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Clock, LogIn, LogOut, Moon, Search, ShieldCheck, Sun, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import { useLibrary } from "../lib/library";
import { SearchBox } from "./SearchBox";

const LINKS = [
  { to: "/", label: "Início", end: true },
  { to: "/movies", label: "Filmes" },
  { to: "/tv", label: "Séries" },
  { to: "/lists", label: "Listas" },
  { to: "/library", label: "Minha lista" },
];

export function Logo() {
  const gradientId = useId();
  return (
    <Link to="/" className="logo" aria-label="Moovia — início">
      <span className="logo__mark" aria-hidden>
        <svg viewBox="0 0 32 32" width="28" height="28">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="var(--accent-2)" />
              <stop offset="1" stopColor="var(--accent)" />
            </linearGradient>
          </defs>
          <rect width="32" height="32" rx="9" fill={`url(#${gradientId})`} />
          <path d="M8 22V10.5c0-.6.7-.9 1.1-.5L16 16l6.9-6c.4-.4 1.1-.1 1.1.5V22" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="logo__text">moovia</span>
    </Link>
  );
}

export function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileSearch, setMobileSearch] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => setMobileSearch(false), [location.pathname]);

  return (
    <header className={`header ${scrolled ? "is-scrolled" : ""} ${mobileSearch ? "is-searching" : ""}`}>
      <div className="header__inner container">
        <Logo />
        <nav className="header__nav" aria-label="Principal">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => `header__link ${isActive ? "is-active" : ""}`}>
              {l.label}
              {l.to === "/library" && <LibraryCount />}
            </NavLink>
          ))}
        </nav>
        <div className="header__search">
          <SearchBox onNavigate={() => setMobileSearch(false)} autoFocus={mobileSearch} key={mobileSearch ? "m" : "d"} />
        </div>
        <div className="header__actions">
          <button
            type="button"
            className="icon-btn header__search-toggle"
            onClick={() => setMobileSearch((v) => !v)}
            aria-label={mobileSearch ? "Fechar busca" : "Abrir busca"}
          >
            {mobileSearch ? <X size={20} /> : <Search size={20} />}
          </button>
          <ThemeToggle />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}

function LibraryCount() {
  const library = useLibrary();
  const { canUseLibrary } = useAuth();
  const count = Object.values(library).filter((i) => i.status === "watchlist").length;
  if (!count || !canUseLibrary) return null;
  return (
    <span className="header__badge" aria-label={`${count} para ver`}>
      {count > 99 ? "99+" : count}
    </span>
  );
}

function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const label = theme === "dark" ? "Ativar tema claro" : "Ativar tema escuro";
  return (
    <button type="button" className="icon-btn" onClick={toggleTheme} aria-label={label} title={label}>
      {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
    </button>
  );
}

function UserMenu() {
  const { user, loading, available, account, isAdmin, login, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  if (!available) return null;
  if (loading) return <span className="avatar avatar--skeleton skeleton" aria-hidden />;

  if (!user) {
    return (
      <button type="button" className="btn btn--primary btn--sm header__login" onClick={login}>
        <LogIn size={16} /> <span>Entrar</span>
      </button>
    );
  }

  return (
    <div className="user-menu" ref={ref}>
      <button
        type="button"
        className="avatar"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Conta de ${user.name}`}
      >
        {user.photoURL ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" /> : <span>{user.name.charAt(0)}</span>}
        {account === "pending" && <span className="avatar__dot" aria-label="Conta aguardando validação" />}
      </button>
      {open && (
        <div className="user-menu__panel" role="menu">
          <div className="user-menu__info">
            <strong>{user.name}</strong>
            {user.email && <span>{user.email}</span>}
            {account === "pending" && (
              <span className="account-pill account-pill--pending">
                <Clock size={12} /> Aguardando validação
              </span>
            )}
            {account === "rejected" && <span className="account-pill account-pill--rejected">Conta não aprovada</span>}
          </div>
          {isAdmin && (
            <Link to="/admin" role="menuitem" className="user-menu__item" onClick={() => setOpen(false)}>
              <ShieldCheck size={16} /> Painel de admin
            </Link>
          )}
          <Link to="/library" role="menuitem" className="user-menu__item" onClick={() => setOpen(false)}>
            Minha lista
          </Link>
          <button
            type="button"
            role="menuitem"
            className="user-menu__item"
            onClick={() => {
              setOpen(false);
              void logout();
            }}
          >
            <LogOut size={16} /> Sair
          </button>
        </div>
      )}
    </div>
  );
}
