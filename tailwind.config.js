/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#090A0C',
        surface: {
          DEFAULT: '#101215',
          elevated: '#17191E',
          hover: '#1F2229',
        },
        border: {
          DEFAULT: '#23262E',
          bright: '#333842',
        },
        accent: {
          cyan: '#E5E7EB',
          blue: '#9CA3AF',
          indigo: '#6B7280',
        },
        win: '#4ADE80',
        loss: '#F87171',
        draw: '#FBBF24',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        glow: 'none',
        'glow-strong': 'none',
        card: '0 8px 30px rgba(0, 0, 0, 0.45)',
      },
    },
  },
  plugins: [],
};
