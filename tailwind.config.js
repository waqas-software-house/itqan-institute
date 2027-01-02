/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ['class', '[data-theme="dark"]'],
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/features/**/*.{js,ts,jsx,tsx,mdx}',
    './src/lib/**/*.{js,ts,jsx,tsx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        card: 'var(--background-card)',
        primary: {
          DEFAULT: 'var(--primary)',
          dark: 'var(--primary-dark)',
          light: 'var(--primary-light)',
          soft: 'var(--primary-soft)',
        },
        gold: {
          DEFAULT: '#D4AF37',
          classic: '#C9A84C',
          light: '#F3E3AD',
          dark: '#9C7A27',
        },
        obsidian: {
          DEFAULT: '#050B09',
          deep: '#030706',
          surface: '#0A1511',
          elevated: '#10201A',
        },
      },
      fontFamily: {
        arabic: ['Noto Naskh Arabic', 'Amiri', 'Traditional Arabic', 'serif'],
        urdu: ['Jameel Noori Nastaleeq', 'serif'],
        display: ['Cormorant Garamond', 'Cinzel', 'Palatino Linotype', 'Book Antiqua', 'Georgia', 'serif'],
        brand: ['Cinzel', 'Cormorant Garamond', 'Georgia', 'serif'],
        body: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
      },
      boxShadow: {
        'gold-glow': '0 0 36px -8px rgba(212, 175, 55, 0.35)',
        'gold-soft': '0 20px 60px -20px rgba(0, 0, 0, 0.75), 0 0 30px -12px rgba(212, 175, 55, 0.2)',
        'cinematic': '0 30px 70px -25px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.08)',
      },
    },
  },
  plugins: [],
};
