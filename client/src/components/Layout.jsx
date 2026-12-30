import { useState } from 'react';
import { NavLink, Link, useNavigate } from 'react-router-dom';
import {
  FileCheck2,
  LayoutDashboard,
  Sparkles,
  FolderKanban,
  Menu,
  X,
  LogOut,
  LogIn,
  Home,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export function BrandMark() {
  return (
    <div className="brand-mark">
      <FileCheck2 size={19} strokeWidth={2.2} />
    </div>
  );
}

export function Layout({ title, children, actions }) {
  const { user, isAuthenticated, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const navItems = [
    { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/analyze', label: 'New Analysis', icon: Sparkles },
    { to: '/projects', label: 'Saved Projects', icon: FolderKanban },
  ];

  return (
    <div className="app-shell">
      {sidebarOpen && (
        <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />
      )}

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <Link to="/" className="row" style={{ gap: 10, flexWrap: 'nowrap' }}>
            <BrandMark />
            <div>
              <span className="brand-name">ClearBrief</span>
              <span className="brand-sub">by Team Zoro</span>
            </div>
          </Link>
          <button
            type="button"
            className="btn btn-ghost btn-icon sidebar-close-btn"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          <span className="nav-section-label">Workspace</span>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}

          <span className="nav-section-label" style={{ marginTop: 14 }}>
            More
          </span>
          <NavLink
            to="/"
            onClick={() => setSidebarOpen(false)}
            className="nav-link"
          >
            <Home size={17} />
            <span>Landing Page</span>
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          {isAuthenticated ? (
            <>
              <div className="user-chip">
                <div className="user-avatar">
                  {(user?.name || 'U').slice(0, 1).toUpperCase()}
                </div>
                <div className="user-meta">
                  <div className="user-name">{user?.name}</div>
                  <div className="user-email">{user?.email}</div>
                </div>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
                <LogOut size={15} /> Sign Out
              </button>
            </>
          ) : (
            <Link to="/auth" className="btn btn-primary btn-sm" onClick={() => setSidebarOpen(false)}>
              <LogIn size={15} /> Sign In to Save
            </Link>
          )}
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <span className="topbar-title">{title}</span>
          </div>
          <div className="topbar-right">
            {actions}
            {!actions && (
              <Link to="/analyze" className="btn btn-primary btn-sm">
                <Sparkles size={14} /> Analyse Request
              </Link>
            )}
          </div>
        </header>

        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}
