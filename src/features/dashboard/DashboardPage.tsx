import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { extractErrorMessage } from '../../api/client';
import { dashboardApi } from '../../api/dashboard.api';
import { FormError } from '../../components/form/FormError';
import { Skeleton } from '../../components/ui/Skeleton';
import { useAuth } from '../../hooks/useAuth';
import { AppLayout } from '../../layouts/AppLayout';
import { DashboardCounts } from '../../types';
import { formatRoleLabel } from '../../utils/roles';

export function DashboardPage() {
  const { user } = useAuth();
  const [counts, setCounts] = useState<DashboardCounts | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const data = await dashboardApi.getCounts();
        if (!cancelled) setCounts(data);
      } catch (err) {
        if (!cancelled) setError(extractErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <AppLayout title="Dashboard">
      <FormError message={error} />

      <section
        aria-label="Institutional overview"
        className="bg-surface-container-lowest border border-outline-variant border-l-4 border-l-primary rounded p-gutter-md flex items-center gap-gutter-md"
      >
        <img
          src="/srhu-logo.png"
          alt="Swami Rama Himalayan University"
          className="w-12 h-12 object-contain shrink-0 rounded bg-surface-container-lowest border border-outline-variant p-1"
        />
        <div className="flex flex-col min-w-0">
          <span className="font-label text-label-sm text-primary">
            Swami Rama Himalayan University · NAAC A+
          </span>
          <h2 className="font-headline text-headline-md text-on-surface truncate">
            Project Manpower Management System
          </h2>
          <p className="font-body text-body-sm text-on-surface-variant">
            Signed in as <span className="text-on-surface">{user?.employee_name}</span> ({formatRoleLabel(user?.role_name)}).
          </p>
        </div>
      </section>

      <section aria-label="Summary counts" className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
        {[
          {
            key: 'projects',
            label: user?.role_name === 'Project Incharge' ? 'My projects' : 'Projects',
            value: loading ? '—' : counts?.projects.total ?? 0,
            subtitle: loading ? '' : `${counts?.projects.active ?? 0} active`,
            to: '/projects',
          },
          {
            key: 'employees',
            label: user?.role_name === 'Project Incharge' ? 'My employees' : 'Employees',
            value: loading ? '—' : counts?.employees.total ?? 0,
            subtitle: loading ? '' : `${counts?.employees.active ?? 0} active`,
            to: user?.role_name === 'HR Manager' ? '/employees' : undefined,
          },
        ].map((card) => {
          const cardContent = (
            <>
              <span className="font-label text-label-md text-on-surface-variant">{card.label}</span>
              <div className="flex items-baseline justify-between gap-gutter-sm">
                {loading ? (
                  <>
                    <Skeleton className="h-7 w-14" />
                    <Skeleton className="h-4 w-20" />
                  </>
                ) : (
                  <>
                    <span className="font-headline text-headline-lg text-on-surface tabular-nums">
                      {card.value}
                    </span>
                    <span className="font-body text-body-sm text-on-surface-variant tabular-nums">
                      {card.subtitle}
                    </span>
                  </>
                )}
              </div>
            </>
          );

          const baseClassName =
            'bg-surface-container-lowest border border-outline-variant rounded p-gutter-md flex flex-col justify-between gap-gutter-sm';

          return card.to ? (
            <Link
              key={card.key}
              to={card.to}
              className={`${baseClassName} hover:border-primary hover:bg-surface-container-low transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary`}
            >
              {cardContent}
            </Link>
          ) : (
            <div key={card.key} className={baseClassName}>
              {cardContent}
            </div>
          );
        })}
      </section>

      <section className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-md text-on-surface">Quick navigation</h2>
        <p className="font-body text-body-md text-on-surface-variant">
          Signed in as <span className="text-on-surface">{user?.employee_name}</span> ({formatRoleLabel(user?.role_name)}).
        </p>

        <div className="flex flex-wrap gap-gutter-sm pt-gutter-xs">
          {user?.role_name === 'Super Admin' ? (
            <>
              <Link
                to="/projects"
                className="px-gutter-md py-gutter-sm rounded border border-outline-variant bg-surface-container-lowest font-label text-label-md text-on-surface hover:bg-surface-container-low"
              >
                Manage projects
              </Link>
              <Link
                to="/users"
                className="px-gutter-md py-gutter-sm rounded border border-outline-variant bg-surface-container-lowest font-label text-label-md text-on-surface hover:bg-surface-container-low"
              >
                Manage users
              </Link>
              <Link
                to="/masters"
                className="px-gutter-md py-gutter-sm rounded border border-outline-variant bg-surface-container-lowest font-label text-label-md text-on-surface hover:bg-surface-container-low"
              >
                Manage masters
              </Link>
              <Link
                to="/audit-log"
                className="px-gutter-md py-gutter-sm rounded border border-outline-variant bg-surface-container-lowest font-label text-label-md text-on-surface hover:bg-surface-container-low"
              >
                View audit log
              </Link>
            </>
          ) : null}

          {user?.role_name === 'HR Manager' ? (
            <>
              <Link
                to="/employees"
                className="px-gutter-md py-gutter-sm rounded bg-primary text-on-primary font-label text-label-md hover:bg-on-primary-container"
              >
                Manage employees
              </Link>
              <Link
                to="/projects"
                className="px-gutter-md py-gutter-sm rounded border border-outline-variant bg-surface-container-lowest font-label text-label-md text-on-surface hover:bg-surface-container-low"
              >
                Manage projects
              </Link>
              <Link
                to="/masters"
                className="px-gutter-md py-gutter-sm rounded border border-outline-variant bg-surface-container-lowest font-label text-label-md text-on-surface hover:bg-surface-container-low"
              >
                Manage masters
              </Link>
            </>
          ) : null}

          {user?.role_name === 'Project Incharge' ? (
            <>
              <Link
                to="/projects"
                className="px-gutter-md py-gutter-sm rounded bg-primary text-on-primary font-label text-label-md hover:bg-on-primary-container"
              >
                Open my projects
              </Link>
              <Link
                to="/attendance"
                className="px-gutter-md py-gutter-sm rounded border border-outline-variant bg-surface-container-lowest font-label text-label-md text-on-surface hover:bg-surface-container-low"
              >
                Project attendance
              </Link>
            </>
          ) : null}
        </div>
      </section>
    </AppLayout>
  );
}
