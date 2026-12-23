'use client';

import React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import type { ThemePreference } from '@consist/design-tokens';
import { useTheme } from '@/components/providers/ThemeProvider';

const OPTIONS: Array<{
  value: ThemePreference;
  label: string;
  icon: typeof Sun;
}> = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

export function ThemeToggle({
  onSelect,
  iconOnly = false,
}: {
  iconOnly?: boolean;
  onSelect?: (theme: ThemePreference) => void;
}) {
  const { preference, setPreference } = useTheme();

  return (
    <div
      role="group"
      aria-label="Theme preference"
      className="segmented"
    >
      {OPTIONS.map(({ value, label, icon: Icon }) => {
        const active = preference === value;
        return (
          <button
            key={value}
            type="button"
            aria-pressed={active}
            aria-label={label}
            title={iconOnly ? label : undefined}
            onClick={() => {
              setPreference(value);
              onSelect?.(value);
            }}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
              active
                ? 'bg-surface text-foreground shadow-sm'
                : 'text-foreground-secondary hover:text-foreground'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {iconOnly ? null : <span>{label}</span>}
          </button>
        );
      })}
    </div>
  );
}
