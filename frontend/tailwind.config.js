/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#070B14',
          900: '#0B0F19',
          850: '#0F1626',
          800: '#141D32',
        },
        slate: {
          950: '#0B0F17',
          900: '#111827',
          850: '#172033',
          800: '#1E293B',
          750: '#28354A',
          700: '#334155',
          600: '#475569',
        },
        accent: {
          violet: '#8B5CF6',
          violetHover: '#7C3AED',
          blue: '#3B82F6',
          blueHover: '#2563EB',
          cyan: '#06B6D4',
          emerald: '#10B981',
          amber: '#F59E0B',
          rose: '#EF4444',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        'glow-violet': '0 0 25px -5px rgba(139, 92, 246, 0.25)',
        'glow-blue': '0 0 25px -5px rgba(59, 130, 246, 0.25)',
        'card-dark': '0 4px 20px -2px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.05)',
        'card-hover': '0 10px 25px -3px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(139, 92, 246, 0.3)',
      },
    },
  },
  plugins: [],
}
