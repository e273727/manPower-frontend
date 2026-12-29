interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className = '' }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`animate-pulse rounded bg-surface-container-low ${className}`}
    />
  );
}

export function ProfilePageSkeleton() {
  return (
    <div role="status" aria-label="Loading employee profile" className="flex flex-col gap-gutter-lg">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-16" />
          <div className="flex items-center gap-gutter-sm pt-1">
            <Skeleton className="h-7 w-52" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <Skeleton className="h-4 w-44" />
        </div>
        <div className="flex items-center gap-gutter-sm">
          <Skeleton className="h-9 w-28" />
          <Skeleton className="h-9 w-28" />
        </div>
      </div>

      <div className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
        {Array.from({ length: 9 }).map((_, idx) => (
          <div key={idx} className="flex flex-col gap-1.5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-5 w-40 max-w-full" />
          </div>
        ))}
      </div>

      <div className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-col gap-1.5">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-4 w-64 max-w-full" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="flex flex-col gap-1.5">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-5 w-36 max-w-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function EmployeeFormSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading employee"
      className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
    >
      <div className="flex items-center justify-between gap-gutter-sm">
        <Skeleton className="h-6 w-36" />
        <Skeleton className="h-6 w-24" />
      </div>
      <div className="border-b border-outline-variant flex items-center gap-gutter-lg pb-gutter-sm">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-4 w-36" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md pt-1">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div key={idx} className="flex flex-col gap-1.5">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-10 w-full" />
          </div>
        ))}
      </div>
      {Array.from({ length: 4 }).map((_, idx) => (
        <div key={idx} className="flex flex-col gap-1.5">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-10 w-full" />
        </div>
      ))}
      <div className="flex items-center justify-end gap-gutter-sm pt-gutter-xs border-t border-outline-variant">
        <Skeleton className="h-9 w-20" />
        <Skeleton className="h-9 w-28" />
      </div>
    </div>
  );
}

export function ProjectDetailSkeleton() {
  return (
    <div role="status" aria-label="Loading project" className="flex flex-col gap-gutter-lg">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-16" />
          <div className="flex items-center gap-gutter-sm pt-1">
            <Skeleton className="h-7 w-72 max-w-full" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
        </div>
        <Skeleton className="h-9 w-28" />
      </div>

      <div className="border-b border-outline-variant flex flex-wrap gap-gutter-lg pb-gutter-sm">
        {Array.from({ length: 4 }).map((_, idx) => (
          <Skeleton key={idx} className="h-4 w-24" />
        ))}
      </div>

      <div className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="flex flex-col gap-1.5">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-5 w-44 max-w-full" />
          </div>
        ))}
      </div>

      <div className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-sm">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
      </div>
    </div>
  );
}

export function ProjectFormSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading project"
      className="bg-surface-container-lowest border border-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
    >
      <Skeleton className="h-6 w-32" />
      <div className="max-w-xl flex flex-col gap-gutter-md">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div key={idx} className="flex flex-col gap-1.5">
            <Skeleton className="h-4 w-28" />
            <Skeleton className={idx === 1 ? 'h-20 w-full' : 'h-10 w-full'} />
          </div>
        ))}
        <div className="flex items-center justify-end gap-gutter-sm pt-gutter-xs">
          <Skeleton className="h-9 w-20" />
          <Skeleton className="h-9 w-28" />
        </div>
      </div>
    </div>
  );
}

export function AttendanceSheetSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading attendance sheet"
      className="bg-surface-container-lowest border border-outline-variant rounded overflow-hidden"
    >
      <div className="px-gutter-lg py-gutter-md border-b border-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-1.5">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-4 w-64 max-w-full" />
        </div>
        <div className="flex items-center gap-gutter-sm">
          <Skeleton className="h-8 w-24" />
          <Skeleton className="h-8 w-28" />
        </div>
      </div>
      <div className="divide-y divide-outline-variant">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="px-gutter-md py-3 flex items-center justify-between gap-gutter-md">
            <div className="flex flex-col gap-1.5 flex-1">
              <Skeleton className="h-4 w-44 max-w-full" />
              <Skeleton className="h-3 w-24" />
            </div>
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-5 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}
