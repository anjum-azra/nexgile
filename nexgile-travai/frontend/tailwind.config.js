/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          DEFAULT: '#142D26',
          light: '#1F4238',
          deep: '#0E201B',
        },
        charcoal: {
          DEFAULT: '#151917',
          soft: '#1E2421',
        },
        ivory: {
          DEFAULT: '#F8F5EE',
          warm: '#F2EDE2',
          pure: '#FCFBF8',
        },
        champagne: {
          DEFAULT: '#C5A46D',
          light: '#D9BF91',
          muted: '#A88952',
          wash: '#F5EFE2',
        },
        sage: {
          DEFAULT: '#A4B3A5',
          light: '#DAE2DA',
          deep: '#5C6F5F',
        },
        stone: {
          DEFAULT: '#E7E3DA',
          deep: '#D6D0C4',
        },
        ink: '#202822',
        muted: '#747D75',
        terracotta: '#9E4D3E',
      },
      fontFamily: {
        serif: ['"Playfair Display"', '"Cormorant Garamond"', 'Georgia', 'serif'],
        display: ['"Cormorant Garamond"', '"Playfair Display"', 'Georgia', 'serif'],
        sans: ['Manrope', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      borderRadius: {
        luxury: '10px',
      },
      boxShadow: {
        soft: '0 2px 12px -2px rgba(20, 45, 38, 0.06), 0 1px 3px rgba(20, 45, 38, 0.04)',
        elevated: '0 12px 32px -8px rgba(20, 45, 38, 0.12), 0 2px 6px rgba(20, 45, 38, 0.05)',
        drawer: '-12px 0 40px -12px rgba(21, 25, 23, 0.18)',
      },
      transitionTimingFunction: {
        luxury: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
};
