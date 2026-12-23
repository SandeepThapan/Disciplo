import React from 'react';

export function Card({
  className = '',
  interactive = false,
  children,
}: {
  className?: string;
  interactive?: boolean;
  children: React.ReactNode;
}) {
  // Tailwind can't resolve conflicting paddings by class order, so the default
  // only applies when the caller doesn't set its own.
  const padding = /(^|\s)p-\d/.test(className) ? '' : 'p-4 sm:p-6';

  return (
    <div
      className={`rounded-2xl border border-border bg-surface ${padding} ${
        interactive
          ? 'transition-colors hover:border-border-strong'
          : ''
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex items-start justify-between gap-4">
      <div>
        <h2 className="text-base font-semibold tracking-tight text-foreground">
          {title}
        </h2>
        {description ? (
          <p className="mt-1 text-sm text-foreground-secondary">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}
