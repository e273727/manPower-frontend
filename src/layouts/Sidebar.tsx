import { NavLink } from 'react-router-dom';
import { X } from 'lucide-react';
import { RoleName } from '../types';
import { ROLE_MENU } from '../utils/roles';

interface SidebarProps {
  roleName: RoleName;
  open: boolean;
  onClose: () => void;
}

export function Sidebar({ roleName, open, onClose }: SidebarProps) {
  const items = ROLE_MENU[roleName] || [];

  return (
    <>
      {open ? (
        <div
          className="fixed inset-0 bg-on-surface/20 z-30 lg:hidden"
          aria-hidden="true"
          onClick={onClose}
        />
      ) : null}

      <aside
        aria-label="Primary navigation"
        className={`fixed lg:static inset-y-0 left-0 z-40 w-56 shrink-0 min-h-screen bg-surface-container-lowest border-r border-outline-variant flex flex-col transition-transform duration-surface-enter ${
          open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-14 px-gutter-md border-b border-outline-variant flex items-center justify-between">
          <NavLink
            to="/"
            onClick={onClose}
            className="font-label text-label-lg text-on-surface tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm"
          >
            PMMS
          </NavLink>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="lg:hidden inline-flex items-center justify-center w-8 h-8 rounded text-on-surface-variant hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 p-gutter-sm flex flex-col gap-1" aria-label={`${roleName} menu`}>
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              onClick={onClose}
              className={({ isActive }) =>
                `px-gutter-md py-gutter-sm rounded font-label text-label-lg transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  isActive
                    ? 'bg-primary-container text-on-primary-container'
                    : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="p-gutter-md border-t border-outline-variant">
          <p className="font-body text-body-sm text-on-surface-variant">Role: {roleName}</p>
        </div>
      </aside>
    </>
  );
}
