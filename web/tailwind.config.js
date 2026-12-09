/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#04060A',
        'ink-2': '#070B12',
        accent: '#35E7FF',
      },
      fontFamily: {
        sans: ['InterVariable', 'Inter', 'IBM Plex Sans Arabic', 'system-ui', 'sans-serif'],
        arabic: ['IBM Plex Sans Arabic', 'InterVariable', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
