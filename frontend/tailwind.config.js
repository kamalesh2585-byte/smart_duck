/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F5F5F0',
        surface: '#FFFFFF',
        subtle: '#F7F8F3',
        ink: '#242821',
        charcoal: '#485043',
        muted: '#737B6B',
        line: '#E6E8DF',
        'line-strong': '#D6DACD',
        navy: {
          DEFAULT: '#20271F',
          raised: '#2C3528',
          border: '#3D4937',
        },
        accent: {
          DEFAULT: '#C64B16',
          hover: '#AA3B0C',
          soft: '#FFF1E8',
        },
        success: {
          DEFAULT: '#0F7A52',
          soft: '#ECFDF5',
        },
        warning: {
          DEFAULT: '#B45309',
          soft: '#FFFBEB',
        },
        danger: {
          DEFAULT: '#B91C1C',
          soft: '#FEF2F2',
        },
      },
      fontFamily: {
        sans: ['Manrope', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['IBM Plex Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        card: '0 2px 4px rgba(32, 39, 31, 0.025)',
        'card-hover': '0 4px 12px rgba(17, 24, 39, 0.06), 0 1px 2px rgba(17, 24, 39, 0.03)',
        popover: '0 12px 32px rgba(17, 24, 39, 0.10), 0 2px 6px rgba(17, 24, 39, 0.04)',
        control: '0 1px 2px rgba(17, 24, 39, 0.05)',
      },
      borderRadius: {
        DEFAULT: '6px',
        md: '7px',
        lg: '12px',
        xl: '16px',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0', transform: 'translateY(3px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'pulse-ring': {
          '0%': { boxShadow: '0 0 0 0 rgba(15, 122, 82, 0.4)' },
          '70%': { boxShadow: '0 0 0 5px rgba(15, 122, 82, 0)' },
          '100%': { boxShadow: '0 0 0 0 rgba(15, 122, 82, 0)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 160ms ease-out both',
        'pulse-ring': 'pulse-ring 2.6s ease-out infinite',
      },
    },
  },
  plugins: [],
}
