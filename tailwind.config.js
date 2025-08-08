/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'paw-orange': '#FF8C42',
        'paw-pink': '#FF6B9D',
        'paw-purple': '#A855F7',
        'paw-blue': '#3B82F6',
        'paw-green': '#10B981',
      },
      fontFamily: {
        'rounded': ['ui-rounded', 'SF Pro Rounded', 'system-ui', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
