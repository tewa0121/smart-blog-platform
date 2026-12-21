export function CardSkeleton() {
  return (
    <div className="card animate-pulse overflow-hidden" aria-hidden="true">
      <div className="h-44 bg-gray-200 dark:bg-slate-700" />
      <div className="space-y-3 p-4">
        <div className="h-3 w-1/4 rounded bg-gray-200 dark:bg-slate-700" />
        <div className="h-5 w-3/4 rounded bg-gray-200 dark:bg-slate-700" />
        <div className="h-3 rounded bg-gray-200 dark:bg-slate-700" />
        <div className="h-3 w-5/6 rounded bg-gray-200 dark:bg-slate-700" />
      </div>
    </div>
  );
}

export const GridSkeleton = ({ n = 6 }) => (
  <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: n }, (_, i) => <CardSkeleton key={i} />)}</div>
);
