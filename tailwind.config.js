/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#1F7A38',
        accent: '#C99212',
        midnight: '#E8F3E4',
        sky: '#2B7FA3',
      },
      fontFamily: {
        display: ['Poppins', 'Inter', 'system-ui'],
        body: ['Inter', 'system-ui'],
      },
    },
  },
  plugins: [],
}
