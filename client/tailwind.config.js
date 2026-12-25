/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          teal: '#0c7c73',
          'teal-dark': '#09615a',
          'teal-light': '#eaf5f4',
          'teal-panel': '#eff4f4',
          coral: '#df5333',
          'coral-dark': '#c54325',
        },
        ink: {
          DEFAULT: '#1c2b2d',
          muted: '#5d6f73',
          subtle: '#86979b',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
