/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        midnight: { DEFAULT: '#10243A', 800: '#17314C', 700: '#1E3E5F', 900: '#0B1826' },
        himalaya: { DEFAULT: '#315B76', 300: '#6E96AE', 100: '#DCE7ED' },
        warm: { DEFAULT: '#F7F5F0', 200: '#EEEAE0', 300: '#E2DCCD' },
        gold: { DEFAULT: '#C5A46D', 600: '#A8864F', 100: '#F1E7D3' },
        charcoal: '#252525',
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: { card: '0 1px 2px rgba(16,36,58,.06), 0 12px 32px -12px rgba(16,36,58,.18)' },
      keyframes: {
        kenburns: { '0%': { transform: 'scale(1.02)' }, '100%': { transform: 'scale(1.1)' } },
        fadeup: { '0%': { opacity: 0, transform: 'translateY(18px)' }, '100%': { opacity: 1, transform: 'none' } },
      },
      animation: { kenburns: 'kenburns 14s ease-out forwards', fadeup: 'fadeup .8s ease-out both' },
    },
  },
  plugins: [],
};
