/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50:  "#eef5ff",
          100: "#d9e8ff",
          200: "#bcd4ff",
          300: "#8eb8ff",
          400: "#5a91ff",
          500: "#3366ff",
          600: "#1a45f5",
          700: "#1333e1",
          800: "#162ab6",
          900: "#172a8f",
          950: "#111c5e",
        },
      },
      fontFamily: {
        sans: ["'DM Sans'", "sans-serif"],
        display: ["'Syne'", "sans-serif"],
        mono: ["'JetBrains Mono'", "monospace"],
      },
    },
  },
  plugins: [],
};

