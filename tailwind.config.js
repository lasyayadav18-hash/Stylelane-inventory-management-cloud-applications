/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          DEFAULT: '#111111',
          soft: '#1D1D1D',
          muted: '#2B2B2B',
        },
        ivory: {
          DEFAULT: '#FAF8F5',
          warm: '#F5F0E8',
        },
        sand: {
          DEFAULT: '#EAE1D3',
          deep: '#D8CCB9',
        },
        gold: {
          DEFAULT: '#C5A059',
          light: '#DFC48C',
          dark: '#A47E38',
          soft: '#F6EFE0',
        },
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        luxury: '0 10px 40px -12px rgba(17, 17, 17, 0.12)',
        gold: '0 8px 28px -8px rgba(197, 160, 89, 0.35)',
        card: '0 2px 14px -4px rgba(17, 17, 17, 0.06)',
      },
    },
  },
  plugins: [],
};
