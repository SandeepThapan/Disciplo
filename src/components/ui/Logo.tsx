import React from 'react';

export function LogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/icons/icon.svg" alt="" className={`shrink-0 ${className}`} />
  );
}
