import type { Config } from 'tailwindcss';

/**
 * Palette: Notion's neutrals, with Baja Blast teal as the single accent.
 * Every value is also exposed as a CSS variable in src/styles.css so components
 * can reach for either `bg-surface` or `var(--surface)`.
 *
 * Note: this project compiles Tailwind v4 (CSS-first config), so the live
 * source of truth for these tokens is the @theme block in src/styles.css.
 * This file is kept for reference only.
 */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--bg)',
        surface: {
          DEFAULT: 'var(--surface)',
          2: 'var(--surface-2)',
          3: 'var(--surface-3)',
        },
        line: {
          DEFAULT: 'var(--border)',
          strong: 'var(--border-strong)',
        },
        ink: {
          DEFAULT: 'var(--text)',
          2: 'var(--text-2)',
          3: 'var(--text-3)',
        },
        accent: {
          DEFAULT: 'var(--accent)',
          600: 'var(--accent-600)',
          700: 'var(--accent-700)',
          soft: 'var(--accent-soft)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif'],
      },
      borderRadius: {
        sm: '6px',
        DEFAULT: '10px',
        lg: '16px',
        xl: '22px',
      },
      boxShadow: {
        sm: '0 1px 2px rgba(15,15,15,.06), 0 1px 3px rgba(15,15,15,.04)',
        DEFAULT: '0 2px 4px rgba(15,15,15,.04), 0 8px 24px rgba(15,15,15,.06)',
        lg: '0 4px 12px rgba(15,15,15,.06), 0 24px 60px rgba(15,15,15,.10)',
      },
      transitionTimingFunction: {
        smooth: 'cubic-bezier(.2,.8,.2,1)',
      },
    },
  },
  plugins: [],
} satisfies Config;
