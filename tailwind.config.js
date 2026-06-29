/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Bebas Neue"', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        ink: '#0b0d0f',
        panel: '#16191d',
        line: '#262b31',
        lime: '#c6f752',
        sub: '#8a929b',
      },
    },
  },
  plugins: [],
}
