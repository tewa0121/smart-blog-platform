import typography from '@tailwindcss/typography';

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', '"Noto Sans Ethiopic"', 'Nyala', '"Abyssinica SIL"', 'sans-serif'],
        serif: ['Georgia', 'Cambria', '"Times New Roman"', '"Noto Serif Ethiopic"', 'Nyala', 'serif'],
      },
    },
  },
  plugins: [typography],
};
