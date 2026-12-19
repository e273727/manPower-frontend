import { NavLink } from 'react-router-dom';
import { X } from 'lucide-react';
import { RoleName } from '../types';
import { formatRoleLabel, ROLE_MENU } from '../utils/roles';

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
        <div className="h-16 px-gutter-md border-b border-outline-variant flex items-center justify-between gap-gutter-sm">
          <NavLink
            to="/"
            onClick={onClose}
            className="flex items-center gap-gutter-sm min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-sm cursor-pointer"
          >
            <img
              src="/srhu-logo.png"
              alt="SRHU"
              className="w-9 h-9 object-contain shrink-0 rounded-sm bg-surface-container-lowest border border-outline-variant p-0.5"
            />
            <div className="flex flex-col min-w-0">
              <span className="font-label text-label-lg text-primary truncate leading-tight">
                SRHU PMMS
              </span>
              <span className="font-body text-label-sm text-on-surface-variant truncate leading-tight">
                Manpower Portal
              </span>
            </div>
          </NavLink>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded text-on-surface-variant hover:bg-surface-container-low focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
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
                `px-gutter-md py-gutter-sm rounded font-label text-label-lg transition-colors duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer ${
                  isActive
                    ? 'bg-primary-container text-on-primary-container border-l-2 border-primary'
                    : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="p-gutter-md border-t border-outline-variant flex flex-col gap-0.5">
          <p className="font-label text-label-sm text-on-surface">Swami Rama Himalayan University</p>
          <p className="font-body text-body-sm text-on-surface-variant">Role: {formatRoleLabel(roleName)}</p>
        </div>
      </aside>
    </>
  );
}
