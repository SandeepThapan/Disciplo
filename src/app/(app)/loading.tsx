export default function AppLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-28 w-full rounded-2xl border border-border bg-surface/80 p-6">
        <div className="h-3 w-36 rounded bg-surface-muted" />
        <div className="mt-3 h-6 w-56 rounded bg-surface-muted" />
        <div className="mt-2 h-4 w-72 max-w-full rounded bg-surface-muted" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="h-36 rounded-2xl border border-border bg-surface/80 p-5" />
        <div className="h-36 rounded-2xl border border-border bg-surface/80 p-5" />
        <div className="h-36 rounded-2xl border border-border bg-surface/80 p-5" />
      </div>
      <div className="h-56 w-full rounded-2xl border border-border bg-surface/80 p-5" />
    </div>
  );
}
