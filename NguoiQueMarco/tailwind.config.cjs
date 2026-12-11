/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/popup/**/*.{ts,tsx,html}'],
  theme: {
    extend: {
      colors: { ink: '#0b0e17', panel: '#131826', edge: '#232b40', neon: '#22d3ee', hot: '#f43f5e', gold: '#fbbf24' },
      fontFamily: { sans: ['Segoe UI', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};
