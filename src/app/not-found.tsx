import Link from 'next/link';

export default function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <p className="text-xs font-semibold uppercase tracking-widest text-muted">
        404
      </p>
      <h1 className="mt-2 text-[1.625rem] font-bold leading-tight tracking-tight text-foreground sm:text-3xl">
        Page not found
      </h1>
      <p className="mt-2 max-w-sm text-sm text-foreground-secondary">
        The page you requested does not exist or has moved.
      </p>
      <Link
        href="/dashboard"
        className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-accent px-5 text-sm font-medium text-accent-foreground hover:bg-accent-hover"
      >
        Go to Dashboard
      </Link>
    </main>
  );
}
