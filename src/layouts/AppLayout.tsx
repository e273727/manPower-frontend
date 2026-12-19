import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Menu } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { formatRoleLabel } from '../utils/roles';
import { Sidebar } from './Sidebar';

interface AppLayoutProps {
  title: string;
  children: React.ReactNode;
}

export function AppLayout({ title, children }: AppLayoutProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('click', handleOutside);
    return () => document.removeEventListener('click', handleOutside);
  }, []);

  if (!user) return null;

  async function handleSignOut() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-screen flex bg-surface">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-gutter-md focus:py-gutter-sm focus:rounded focus:bg-primary focus:text-on-primary focus:font-label focus:text-label-md"
      >
        Skip to main content
      </a>

      <Sidebar roleName={user.role_name} open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-surface-container-lowest border-b border-outline-variant px-gutter-lg flex items-center justify-between gap-gutter-md sticky top-0 z-20">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded text-on-surface-variant hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-headline text-headline-md text-on-surface truncate">{title}</h1>
            <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container font-label text-label-sm">
              SRHU
            </span>
          </div>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              aria-expanded={menuOpen}
              aria-haspopup="true"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="inline-flex items-center gap-gutter-sm px-gutter-sm py-1.5 rounded border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-state-change cursor-pointer"
            >
              <span className="font-label text-label-md text-on-surface">{user.employee_name}</span>
              <ChevronDown className="w-4 h-4 text-on-surface-variant" />
            </button>

            {menuOpen ? (
              <div
                role="menu"
                className="absolute right-0 mt-1 w-52 bg-surface-container-lowest border border-outline-variant rounded py-1 z-30"
              >
                <div className="px-gutter-md py-gutter-sm border-b border-outline-variant">
                  <p className="font-label text-label-md text-on-surface">{user.employee_name}</p>
                  <p className="font-body text-body-sm text-on-surface-variant">{formatRoleLabel(user.role_name)}</p>
                </div>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleSignOut}
                  className="w-full text-left block px-gutter-md py-gutter-sm font-body text-body-sm text-on-error-container hover:bg-error-container"
                >
                  Sign out
                </button>
              </div>
            ) : null}
          </div>
        </header>

        <main id="main-content" className="flex-1 p-gutter-lg lg:p-gutter-xl">
          <div className="max-w-6xl mx-auto flex flex-col gap-gutter-xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
