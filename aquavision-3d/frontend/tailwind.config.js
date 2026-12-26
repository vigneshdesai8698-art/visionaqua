/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#040a17',
          900: '#071226',
          850: '#0a1934',
          800: '#0f2347',
          700: '#163261',
        },
        aqua: {
          300: '#7ce8ff',
          400: '#38d3ff',
          500: '#0ea5e9',
          600: '#0284c7',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 24px rgba(56, 211, 255, 0.18)',
        'glow-sm': '0 0 12px rgba(14, 165, 233, 0.25)',
      },
    },
  },
  plugins: [],
};
