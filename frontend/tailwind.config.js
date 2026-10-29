/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eff6ff',
          100: '#dbeafe',
          500: '#0084FF', // MailerCloud signature bright electric blue
          600: '#0070df',
          700: '#005bb5',
        },
      },
    },
  },
  plugins: [],
}
