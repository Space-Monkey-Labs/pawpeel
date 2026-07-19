/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: "#EF6D55", // Saturated primary coral/orange
        "paw-brown": "#3E2A1B", // New brand brown
        secondary: "#FFC107", // Saturated amber/yellow
        accent: "#8BC34A", // Saturated green
        kawaii: "#E91E63", // Saturated pink/magenta
        brandBlue: "#2196F3",
        "background-light": "#FFFBE6", // Creamier yellow-white
        "background-dark": "#121212",
        // Keeping original colors for backward compatibility if needed, using best matches or keeping as aliases
        'paw-orange': '#FF8C42', 
        'paw-pink': '#FF6B9D',
        'paw-purple': '#A855F7',
        'paw-blue': '#3B82F6',
        'paw-green': '#10B981',
      },
      fontFamily: {
        display: ["Fredoka", "sans-serif"],
        sans: ["Inter", "sans-serif"],
        'rounded': ['ui-rounded', 'SF Pro Rounded', 'system-ui', 'sans-serif'], // Keep existing
      },
      borderRadius: {
        'custom': '2.5rem',
        'sticker': '1.8rem',
      },
      boxShadow: {
        'sticker': '6px 6px 0 0 rgba(0,0,0,1)',
        'pop': '0 12px 0 0 #E64A19',
        'hard': '6px 6px 0px 0px #000',
      }
    },
  },
  plugins: [],
}
