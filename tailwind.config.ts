import type { Config } from 'tailwindcss';

const withOpacity = (cssVar: string) => `rgb(var(${cssVar}) / <alpha-value>)`;

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
      colors: {
        background: withOpacity('--color-background'),
        surface: withOpacity('--color-surface'),
        'surface-elevated': withOpacity('--color-surface-elevated'),
        'surface-muted': withOpacity('--color-surface-muted'),
        border: withOpacity('--color-border'),
        'border-strong': withOpacity('--color-border-strong'),
        foreground: withOpacity('--color-text-primary'),
        'foreground-secondary': withOpacity('--color-text-secondary'),
        muted: withOpacity('--color-text-muted'),
        accent: {
          DEFAULT: withOpacity('--color-accent'),
          hover: withOpacity('--color-accent-hover'),
          foreground: withOpacity('--color-accent-foreground'),
          subtle: withOpacity('--color-accent-subtle'),
        },
        success: {
          DEFAULT: withOpacity('--color-success'),
          subtle: withOpacity('--color-success-subtle'),
        },
        warning: {
          DEFAULT: withOpacity('--color-warning'),
          subtle: withOpacity('--color-warning-subtle'),
        },
        danger: {
          DEFAULT: withOpacity('--color-danger'),
          subtle: withOpacity('--color-danger-subtle'),
        },
      },
    },
  },
  plugins: [],
};

export default config;
