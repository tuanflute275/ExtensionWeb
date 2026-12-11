import type { Config } from 'tailwindcss';

export default {
  darkMode: ['class', '[data-devlens-theme="dark"]'],
  // Scoped to the shadow-root host so DevLens's own utility classes never leak
  // onto (or get overridden by) the host page's styles.
  important: '#devlens-root',
  content: ['./src/**/*.{ts,tsx,html}'],
  theme: {
    extend: {
      colors: {
        devlens: {
          bg: 'rgb(var(--devlens-bg) / <alpha-value>)',
          surface: 'rgb(var(--devlens-surface) / <alpha-value>)',
          border: 'rgb(var(--devlens-border) / <alpha-value>)',
          text: 'rgb(var(--devlens-text) / <alpha-value>)',
          muted: 'rgb(var(--devlens-muted) / <alpha-value>)',
          accent: 'rgb(var(--devlens-accent) / <alpha-value>)',
          danger: 'rgb(var(--devlens-danger) / <alpha-value>)',
          warn: 'rgb(var(--devlens-warn) / <alpha-value>)',
          success: 'rgb(var(--devlens-success) / <alpha-value>)',
        },
      },
      fontFamily: {
        mono: [
          'ui-monospace',
          'SFMono-Regular',
          'Consolas',
          '"Liberation Mono"',
          'Menlo',
          'monospace',
        ],
        sans: [
          '"Segoe UI"',
          'system-ui',
          '-apple-system',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
      },
      boxShadow: {
        devlens: '0 8px 24px -4px rgb(0 0 0 / 0.35), 0 2px 6px -2px rgb(0 0 0 / 0.25)',
      },
      animation: {
        'devlens-in': 'devlens-fade-in 120ms ease-out',
        'devlens-pop': 'devlens-pop 150ms cubic-bezier(0.16, 1, 0.3, 1)',
      },
      keyframes: {
        'devlens-fade-in': {
          from: { opacity: '0', transform: 'translateY(4px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'devlens-pop': {
          from: { opacity: '0', transform: 'scale(0.96)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
      },
    },
  },
  plugins: [],
} satisfies Config;
