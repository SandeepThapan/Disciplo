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
  return (
    <div
      className={`rounded-2xl border border-border bg-surface p-6 shadow-sm shadow-black/[0.02] dark:shadow-none transition-all duration-200 ${
        interactive
          ? 'hover:-translate-y-0.5 hover:border-border-strong hover:shadow-md hover:shadow-black/[0.04]'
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
