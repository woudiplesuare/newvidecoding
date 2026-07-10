import type { Config } from 'tailwindcss'

/**
 * Bloomberg-terminal inspired design tokens.
 *
 * The palette is intentionally dark, high-contrast and data-dense. Colours are
 * exposed as CSS custom properties (see `src/renderer/src/index.css`) so themes
 * can be swapped at runtime without recompiling Tailwind.
 */
const config: Config = {
  darkMode: 'class',
  content: ['./src/renderer/index.html', './src/renderer/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Surfaces
        terminal: {
          bg: 'rgb(var(--color-bg) / <alpha-value>)',
          surface: 'rgb(var(--color-surface) / <alpha-value>)',
          elevated: 'rgb(var(--color-elevated) / <alpha-value>)',
          border: 'rgb(var(--color-border) / <alpha-value>)',
          overlay: 'rgb(var(--color-overlay) / <alpha-value>)'
        },
        // Text
        content: {
          primary: 'rgb(var(--color-text-primary) / <alpha-value>)',
          secondary: 'rgb(var(--color-text-secondary) / <alpha-value>)',
          muted: 'rgb(var(--color-text-muted) / <alpha-value>)'
        },
        // Brand + semantic accents
        brand: {
          DEFAULT: 'rgb(var(--color-brand) / <alpha-value>)',
          soft: 'rgb(var(--color-brand-soft) / <alpha-value>)'
        },
        positive: 'rgb(var(--color-positive) / <alpha-value>)',
        negative: 'rgb(var(--color-negative) / <alpha-value>)',
        warning: 'rgb(var(--color-warning) / <alpha-value>)',
        info: 'rgb(var(--color-info) / <alpha-value>)'
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', '"SFMono-Regular"', 'ui-monospace', 'monospace']
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '0.875rem' }]
      },
      boxShadow: {
        panel: '0 1px 0 0 rgb(var(--color-border) / 0.6), 0 12px 32px -16px rgb(0 0 0 / 0.8)',
        glow: '0 0 0 1px rgb(var(--color-brand) / 0.4), 0 0 24px -6px rgb(var(--color-brand) / 0.5)'
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' }
        },
        pulseDot: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.3' }
        }
      },
      animation: {
        'fade-in': 'fade-in 150ms ease-out',
        'pulse-dot': 'pulseDot 1.4s ease-in-out infinite'
      }
    }
  },
  plugins: []
}

export default config
