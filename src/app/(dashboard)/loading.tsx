export default function DashboardLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Memuatkan halaman">
      <div className="space-y-2">
        <div className="skeleton-shimmer h-8 w-56 rounded-xl bg-muted" />
        <div className="skeleton-shimmer h-4 w-80 max-w-full rounded-lg bg-muted" />
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="surface-card flex items-start justify-between gap-3 p-5">
            <div className="w-full space-y-2.5">
              <div className="skeleton-shimmer h-3 w-20 rounded bg-muted" />
              <div className="skeleton-shimmer h-7 w-14 rounded-lg bg-muted" />
            </div>
            <div className="skeleton-shimmer h-10 w-10 shrink-0 rounded-xl bg-muted" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="surface-card space-y-4 p-5 lg:col-span-2">
          <div className="skeleton-shimmer h-4 w-36 rounded bg-muted" />
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="flex items-center gap-3">
              <div className="skeleton-shimmer h-9 w-9 rounded-lg bg-muted" />
              <div className="flex-1 space-y-2">
                <div className="skeleton-shimmer h-3 w-2/3 rounded bg-muted" />
                <div className="skeleton-shimmer h-3 w-1/3 rounded bg-muted" />
              </div>
            </div>
          ))}
        </div>
        <div className="surface-card space-y-3 p-5">
          <div className="skeleton-shimmer h-4 w-32 rounded bg-muted" />
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="skeleton-shimmer h-12 rounded-xl bg-muted" />
          ))}
        </div>
      </div>
    </div>
  );
}
