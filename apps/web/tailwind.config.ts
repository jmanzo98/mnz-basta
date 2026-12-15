import type { Config } from 'tailwindcss';

const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        bg: token('bg'),
        surface: token('surface'),
        border: token('border'),
        text: token('text'),
        muted: token('muted'),
        accent: token('accent'),
        brand: token('brand'),
        pencil: token('pencil'),
        success: token('success'),
        danger: token('danger'),
        warning: token('warning'),
        rule: token('rule'),
        margin: token('margin'),
      },
      fontFamily: {
        sans: ['"Manrope Variable"', 'system-ui', 'sans-serif'],
        display: [
          '"Bricolage Grotesque Variable"',
          '"Manrope Variable"',
          'system-ui',
          'sans-serif',
        ],
        logo: ['"Bricolage Grotesque Variable"', 'system-ui', 'sans-serif'],
        hand: ['Caveat', '"Comic Sans MS"', 'cursive'],
      },
      fontSize: {
        // Escala tipográfica (1.25) + tamaños de exhibición para la letra sorteada.
        letter: ['clamp(6rem, 22vw, 10rem)', { lineHeight: '0.85' }],
        hero: ['clamp(3rem, 9vw, 5.5rem)', { lineHeight: '0.95' }],
      },
      boxShadow: {
        // Sombras "duras" de objeto físico, nada de difuminados.
        press: '0 4px 0 rgb(var(--text))',
        'press-sm': '0 3px 0 rgb(var(--text))',
        sheet: '3px 3px 0 rgb(var(--text) / 0.85)',
      },
      borderRadius: {
        sheet: '12px',
      },
      transitionTimingFunction: {
        ink: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
      },
      transitionDuration: {
        micro: '150ms',
        move: '260ms',
        moment: '700ms',
      },
    },
  },
  plugins: [],
} satisfies Config;
