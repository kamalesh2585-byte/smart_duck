/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F6F7F8',
        surface: '#FFFFFF',
        ink: '#162333',
        charcoal: '#2C3645',
        muted: '#667385',
        line: '#E2E6EB',
        'line-strong': '#CCD3DC',
        accent: {
          DEFAULT: '#356391',
          hover: '#284F77',
          soft: '#EAF0F6',
        },
        success: {
          DEFAULT: '#2C7555',
          soft: '#E8F3EE',
        },
        warning: {
          DEFAULT: '#A66E24',
          soft: '#FBF3E6',
        },
        danger: {
          DEFAULT: '#AC4139',
          soft: '#FBECEA',
        },
      },
      fontFamily: {
        sans: ['Inter', 'IBM Plex Sans', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(22, 35, 51, 0.04)',
        popover: '0 8px 24px rgba(22, 35, 51, 0.10)',
      },
      borderRadius: {
        DEFAULT: '6px',
        md: '6px',
        lg: '8px',
      },
    },
  },
  plugins: [],
}
