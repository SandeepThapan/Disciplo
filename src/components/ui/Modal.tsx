'use client';

import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

const sizeClasses = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-xl',
  xl: 'sm:max-w-2xl',
} as const;

/**
 * Native <dialog> in the browser's top layer: always anchored to the viewport,
 * with focus trapping and Escape handled by the platform. Shown as a bottom
 * sheet on phones and a centered dialog from `sm` up. Mount it only while open.
 */
export function Modal({
  title,
  onClose,
  size = 'md',
  children,
}: {
  title: string;
  onClose: () => void;
  size?: keyof typeof sizeClasses;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    // Start on the dialog itself so phones don't pop the keyboard immediately.
    dialog.focus();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      aria-labelledby={titleId}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        onClose();
      }}
      onClose={() => {
        // Browsers may force-close on a repeated Escape; keep React in step.
        if (!ref.current?.open) onClose();
      }}
      className={`modal mx-auto !mb-0 !mt-auto max-h-[92dvh] w-full max-w-full flex-col overflow-hidden rounded-t-3xl border border-border bg-surface-elevated text-foreground shadow-2xl outline-none open:flex sm:!my-auto sm:max-h-[88dvh] sm:rounded-2xl ${sizeClasses[size]}`}
    >
      <div className="flex shrink-0 items-center justify-between border-b border-border py-3 pl-5 pr-3 sm:pl-6 sm:pr-4">
        <h2 id={titleId} className="text-lg font-semibold tracking-tight">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="flex h-10 w-10 items-center justify-center rounded-full text-foreground-secondary transition-colors hover:bg-surface-muted hover:text-foreground"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 sm:px-6 sm:pb-6">
        {children}
      </div>
    </dialog>
  );
}
