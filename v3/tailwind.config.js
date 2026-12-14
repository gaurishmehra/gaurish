/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        /* RGB channel triples defined in global.css (:root + dark theme).
           Channel form keeps the /opacity modifiers working. */
        paper: {
          DEFAULT: 'rgb(var(--paper) / <alpha-value>)',
          warm: 'rgb(var(--paper-warm) / <alpha-value>)',
          sunk: 'rgb(var(--paper-sunk) / <alpha-value>)',
          tint: 'rgb(var(--paper-tint) / <alpha-value>)',
          card: 'rgb(var(--paper-card) / <alpha-value>)',
        },
        /* Reading ink. Never pure black. */
        ink: {
          DEFAULT: 'rgb(var(--ink) / <alpha-value>)',
          soft: 'rgb(var(--ink-soft) / <alpha-value>)',
          muted: 'rgb(var(--ink-muted) / <alpha-value>)',
          ghost: 'rgb(var(--ink-ghost) / <alpha-value>)',
        },
        /* The one accent: coffee, not orange. */
        coffee: {
          DEFAULT: 'rgb(var(--coffee) / <alpha-value>)',
          deep: 'rgb(var(--coffee-deep) / <alpha-value>)',
          soft: 'rgb(var(--coffee-soft) / <alpha-value>)',
          wash: 'rgb(var(--coffee-wash) / <alpha-value>)',
        },
        gold: {
          DEFAULT: 'rgb(var(--gold) / <alpha-value>)',
          soft: 'rgb(var(--gold-soft) / <alpha-value>)',
        },
        moss: {
          DEFAULT: 'rgb(var(--moss) / <alpha-value>)',
          wash: 'rgb(var(--moss-wash) / <alpha-value>)',
        },
        line: {
          DEFAULT: 'rgb(var(--line) / <alpha-value>)',
          strong: 'rgb(var(--line-strong) / <alpha-value>)',
        },
      },
      fontFamily: {
        display: ['Playfair Display', 'Georgia', 'serif'],
        body: ['DM Sans', 'system-ui', 'sans-serif'],
        mono: ['Space Mono', 'monospace'],
      },
      spacing: {
        '18': '4.5rem',
        '22': '5.5rem',
      },
      maxWidth: {
        sheet: '72rem',
        prose: '34rem',
      },
      boxShadow: {
        card: '0 1px 2px rgba(28, 24, 21, 0.04), 0 10px 26px -18px rgba(60, 45, 30, 0.28)',
        lift: '0 2px 4px rgba(28, 24, 21, 0.05), 0 18px 40px -22px rgba(60, 45, 30, 0.32)',
        device: '0 2px 3px rgba(28, 24, 21, 0.06), 0 34px 60px -32px rgba(60, 45, 30, 0.38)',
      },
      animation: {
        'float': 'float 7s ease-in-out infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-6px)' },
        },
      },
    },
  },
  plugins: [],
}
