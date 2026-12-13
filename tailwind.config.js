/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./App.tsx', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#27C3FF',
        bg: '#0B1020',
        surface: '#121B2E',
        accent: '#7EE4FF',
        danger: '#FF5A5F',
        success: '#2ECC71',
      },
    },
  },
  plugins: [],
};