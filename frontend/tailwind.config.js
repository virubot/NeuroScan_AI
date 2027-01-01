/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        serif: ['Crimson Text', 'Georgia', 'Times New Roman', 'serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'SF Mono', 'monospace'],
      },
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
          muted: 'hsl(var(--primary-muted))',
          subtle: 'hsl(var(--primary-subtle))',
        },
        teal: {
          DEFAULT: 'hsl(var(--teal))',
          foreground: 'hsl(var(--teal-foreground))',
          muted: 'hsl(var(--teal-muted))',
          subtle: 'hsl(var(--teal-subtle))',
        },
        amber: {
          DEFAULT: 'hsl(var(--amber))',
          foreground: 'hsl(var(--amber-foreground))',
          muted: 'hsl(var(--amber-muted))',
          subtle: 'hsl(var(--amber-subtle))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
          muted: 'hsl(var(--destructive-muted))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
          border: 'hsl(var(--card-border))',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      boxShadow: {
        subtle: 'var(--shadow-subtle)',
        soft: 'var(--shadow-soft)',
        medium: 'var(--shadow-medium)',
        elevated: 'var(--shadow-elevated)',
      },
      transitionDuration: {
        fast: '120ms',
        normal: '200ms',
        slow: '300ms',
      },
      fontSize: {
        'display': ['var(--text-4xl)', { lineHeight: 'var(--leading-tight)', letterSpacing: '-0.02em' }],
        'page-title': ['var(--text-3xl)', { lineHeight: 'var(--leading-snug)', letterSpacing: '-0.01em' }],
        'section': ['var(--text-2xl)', { lineHeight: 'var(--leading-snug)', letterSpacing: '-0.005em' }],
        'subsection': ['var(--text-xl)', { lineHeight: 'var(--leading-snug)' }],
        'body': ['var(--text-base)', { lineHeight: 'var(--leading-normal)' }],
        'body-lg': ['var(--text-lg)', { lineHeight: 'var(--leading-relaxed)' }],
        'caption': ['var(--text-sm)', { lineHeight: 'var(--leading-normal)' }],
        'label': ['var(--text-xs)', { lineHeight: 'var(--leading-normal)', letterSpacing: '0.02em' }],
      },
    },
  },
  plugins: [],
}
