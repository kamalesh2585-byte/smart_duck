/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F6F7F9',
        surface: '#FFFFFF',
        subtle: '#F9FAFB',
        ink: '#111827',
        charcoal: '#374151',
        muted: '#6B7280',
        line: '#E5E7EB',
        'line-strong': '#D1D5DB',
        navy: {
          DEFAULT: '#111317',
          raised: '#191C22',
          border: '#262B34',
        },
        accent: {
          DEFAULT: '#1A56DB',
          hover: '#1546B5',
          soft: '#EFF4FF',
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
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['IBM Plex Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(17, 24, 39, 0.04)',
        'card-hover': '0 4px 12px rgba(17, 24, 39, 0.06), 0 1px 2px rgba(17, 24, 39, 0.03)',
        popover: '0 12px 32px rgba(17, 24, 39, 0.10), 0 2px 6px rgba(17, 24, 39, 0.04)',
        control: '0 1px 2px rgba(17, 24, 39, 0.05)',
      },
      borderRadius: {
        DEFAULT: '6px',
        md: '7px',
        lg: '10px',
        xl: '12px',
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
