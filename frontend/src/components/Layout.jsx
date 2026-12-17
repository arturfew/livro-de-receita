import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BookOpen,
  ChefHat,
  Heart,
  LogIn,
  Menu,
  ShieldCheck,
  Tags,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from './BrandLogo';

export default function Layout() {
  const { user, isAuthenticated, isAdmin, pendingModerationCount } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const navClass = ({ isActive }) => `nav-link${isActive ? ' active' : ''}`;

  const renderLinks = () => {
    if (!isAuthenticated) {
      return (
        <>
          <NavLink to="/" end className={navClass}>
            <BookOpen size={17} aria-hidden="true" />
            <span>Receitas</span>
          </NavLink>
          <NavLink to="/entrar" className={navClass}>
            <LogIn size={17} aria-hidden="true" />
            <span>Entrar</span>
          </NavLink>
          <NavLink to="/cadastro" className={({ isActive }) => `nav-link nav-link-cta${isActive ? ' active' : ''}`}>
            <UserPlus size={17} aria-hidden="true" />
            <span>Criar conta</span>
          </NavLink>
        </>
      );
    }

    if (isAdmin) {
      return (
        <>
          <NavLink to="/moderacao" className={navClass}>
            <ShieldCheck size={17} aria-hidden="true" />
            <span>Moderação</span>
            {pendingModerationCount > 0 && (
              <span
                className="nav-badge"
                aria-label={`${pendingModerationCount} receitas aguardando moderação`}
              >
                {pendingModerationCount}
              </span>
            )}
          </NavLink>
          <NavLink to="/" end className={navClass}>
            <BookOpen size={17} aria-hidden="true" />
            <span>Receitas</span>
          </NavLink>
          <NavLink to="/categorias" className={navClass}>
            <Tags size={17} aria-hidden="true" />
            <span>Categorias</span>
          </NavLink>
          <NavLink to="/perfil" className={navClass}>
            <User size={17} aria-hidden="true" />
            <span>{user?.nome || 'Perfil'}</span>
          </NavLink>
        </>
      );
    }

    return (
      <>
        <NavLink to="/" end className={navClass}>
          <BookOpen size={17} aria-hidden="true" />
          <span>Receitas</span>
        </NavLink>
        <NavLink to="/minhas-receitas" className={navClass}>
          <ChefHat size={17} aria-hidden="true" />
          <span>Minhas receitas</span>
        </NavLink>
        <NavLink to="/favoritas" className={navClass}>
          <Heart size={17} aria-hidden="true" />
          <span>Favoritas</span>
        </NavLink>
        <NavLink to="/perfil" className={navClass}>
          <User size={17} aria-hidden="true" />
          <span>{user?.nome || 'Perfil'}</span>
        </NavLink>
      </>
    );
  };

  return (
    <div className="app-shell">
      <header className="site-header">
        <div className="container header-inner">
          <Link to={isAdmin ? '/moderacao' : '/'} className="brand-link">
            <BrandLogo size={44} className="brand-logo-svg" />
            <span className="brand-wordmark">Livro de Receitas</span>
          </Link>

          <nav className="nav-desktop" aria-label="Navegação principal">
            {renderLinks()}
          </nav>

          <button
            type="button"
            className="nav-mobile-toggle"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        {mobileMenuOpen && (
          <nav
            className="nav-mobile-panel open"
            aria-label="Navegação móvel"
          >
            {renderLinks()}
          </nav>
        )}
      </header>

      <main className="main-content">
        <div className="container">
          <Outlet />
        </div>
      </main>

      <footer className="site-footer">
        <div className="container footer-inner">
          <span className="footer-brand">
            <BrandLogo size={28} className="brand-logo-svg" />
            <span>Livro de Receitas — Comunidade culinária</span>
          </span>
          <span>Receitas revisadas antes de ir ao ar</span>
        </div>
      </footer>
    </div>
  );
}
