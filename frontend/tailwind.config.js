/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        // Paper (background)
        paper: 'var(--color-paper)',
        'paper-subtle':  'var(--color-paper-subtle)',
        'paper-raised':  'var(--color-paper-raised)',
        'paper-overlay': 'var(--color-paper-overlay)',

        // Ink (foreground)
        ink:              'var(--color-ink)',
        'ink-secondary':  'var(--color-ink-secondary)',
        'ink-tertiary':   'var(--color-ink-tertiary)',
        'ink-disabled':   'var(--color-ink-disabled)',
        'ink-inverse':    'var(--color-ink-inverse)',

        // Rule
        'rule-faint':  'var(--color-rule-faint)',
        rule:          'var(--color-rule)',
        'rule-strong': 'var(--color-rule-strong)',
        'rule-focus':  'var(--color-rule-focus)',

        // Editorial accent (brass)
        accent:           'var(--color-accent)',
        'accent-emphasis':'var(--color-accent-emphasis)',
        'accent-subtle':  'var(--color-accent-subtle)',

        // Semantic
        bull:           'var(--color-bull)',
        'bull-emphasis':'var(--color-bull-emphasis)',
        'bull-subtle':  'var(--color-bull-subtle)',
        bear:           'var(--color-bear)',
        'bear-emphasis':'var(--color-bear-emphasis)',
        'bear-subtle':  'var(--color-bear-subtle)',
        warn:           'var(--color-warn)',
        'warn-emphasis':'var(--color-warn-emphasis)',
        'warn-subtle':  'var(--color-warn-subtle)',
        info:           'var(--color-info)',
        'info-emphasis':'var(--color-info-emphasis)',
        'info-subtle':  'var(--color-info-subtle)',
        neutral:           'var(--color-neutral)',
        'neutral-emphasis':'var(--color-neutral-emphasis)',
        'neutral-subtle':  'var(--color-neutral-subtle)',

        // Legacy aliases — kept until later phases migrate consumers, then removed.
        // Map old token names to The Brief equivalents so existing components still resolve
        // (they will look visually different, which is expected for the redesign).
        background: 'var(--color-paper)',
        foreground: 'var(--color-ink)',
        primary:   { DEFAULT: 'var(--color-ink)',          foreground: 'var(--color-ink-inverse)' },
        secondary: { DEFAULT: 'var(--color-paper-subtle)', foreground: 'var(--color-ink)' },
        card:      { DEFAULT: 'var(--color-paper-raised)', foreground: 'var(--color-ink)' },
      },
      fontFamily: {
        serif:   ['var(--font-serif)'],
        display: ['var(--font-display)'],
        sans:    ['var(--font-sans)'],
        mono:    ['var(--font-mono)'],
      },
      fontSize: {
        // Editorial display & headlines (serif)
        display:    ['64px', { lineHeight: '68px', letterSpacing: '-0.02em' }],
        headline:   ['44px', { lineHeight: '48px', letterSpacing: '-0.01em' }],
        subhead:    ['28px', { lineHeight: '34px', letterSpacing: '-0.005em' }],
        lead:       ['22px', { lineHeight: '32px' }],
        // Body (serif)
        'body-lg':  ['18px', { lineHeight: '28px' }],
        body:       ['16px', { lineHeight: '26px' }],
        'body-sm':  ['14px', { lineHeight: '22px' }],
        // Chrome (sans)
        chrome:     ['14px', { lineHeight: '20px' }],
        'chrome-sm':['13px', { lineHeight: '18px' }],
        // Caption / micro
        caption:    ['12px', { lineHeight: '18px' }],
        micro:      ['11px', { lineHeight: '16px', letterSpacing: '0.04em' }],
      },
      borderRadius: {
        xs:    'var(--radius-xs)',
        sm:    'var(--radius-sm)',
        md:    'var(--radius-md)',
        lg:    'var(--radius-lg)',
        xl:    'var(--radius-xl)',
        '2xl': 'var(--radius-2xl)',
        full:  'var(--radius-full)',
      },
      boxShadow: {
        'elev-1': 'var(--elev-1)',
        'elev-2': 'var(--elev-2)',
        'elev-3': 'var(--elev-3)',
        'elev-4': 'var(--elev-4)',
      },
      transitionDuration: {
        fast: 'var(--dur-fast)',
        base: 'var(--dur-base)',
        slow: 'var(--dur-slow)',
        page: 'var(--dur-page)',
      },
      transitionTimingFunction: {
        standard:   'var(--ease-standard)',
        decelerate: 'var(--ease-decelerate)',
        anticipate: 'var(--ease-anticipate)',
      },
      animation: {
        'fade-in':  'fadeIn var(--dur-base) var(--ease-decelerate)',
        'slide-up': 'slideUp var(--dur-slow) var(--ease-decelerate)',
      },
      keyframes: {
        fadeIn:  { '0%': { opacity: 0 },                                '100%': { opacity: 1 } },
        slideUp: { '0%': { transform: 'translateY(20px)', opacity: 0 }, '100%': { transform: 'translateY(0)', opacity: 1 } },
      },
    },
  },
  plugins: [require('@tailwindcss/typography')],
};
