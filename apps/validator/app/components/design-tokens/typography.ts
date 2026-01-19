/**
 * Typography tokens for consistent text styling
 */

export const typography = {
  /** Page titles - 36px/40px */
  display: {
    className: 'text-4xl font-bold tracking-tight',
    fontSize: '2.25rem',
    lineHeight: '2.5rem',
    fontWeight: 700,
  },
  /** Section headers - 30px/36px */
  h1: {
    className: 'text-3xl font-semibold',
    fontSize: '1.875rem',
    lineHeight: '2.25rem',
    fontWeight: 600,
  },
  /** Subsection headers - 24px/32px */
  h2: {
    className: 'text-2xl font-semibold',
    fontSize: '1.5rem',
    lineHeight: '2rem',
    fontWeight: 600,
  },
  /** Card headers - 20px/28px */
  h3: {
    className: 'text-xl font-medium',
    fontSize: '1.25rem',
    lineHeight: '1.75rem',
    fontWeight: 500,
  },
  /** Large body text - 18px/28px */
  large: {
    className: 'text-lg',
    fontSize: '1.125rem',
    lineHeight: '1.75rem',
    fontWeight: 400,
  },
  /** Default body text - 16px/24px */
  body: {
    className: 'text-base',
    fontSize: '1rem',
    lineHeight: '1.5rem',
    fontWeight: 400,
  },
  /** Small text - 14px/20px */
  small: {
    className: 'text-sm',
    fontSize: '0.875rem',
    lineHeight: '1.25rem',
    fontWeight: 400,
  },
  /** Caption text - 12px/16px */
  caption: {
    className: 'text-xs text-muted-foreground',
    fontSize: '0.75rem',
    lineHeight: '1rem',
    fontWeight: 400,
  },
  /** Code/monospace text */
  code: {
    className: 'font-mono text-sm',
    fontSize: '0.875rem',
    lineHeight: '1.25rem',
    fontWeight: 400,
  },
} as const;

export type TypographyKey = keyof typeof typography;
export type TypographyValue = typeof typography[TypographyKey];

// Semantic text style classes
export const textStyles = {
  /** For primary headings */
  heading: typography.h1.className,
  /** For secondary headings */
  subheading: typography.h2.className,
  /** For card or section titles */
  title: typography.h3.className,
  /** For emphasized body text */
  lead: typography.large.className,
  /** For standard body text */
  body: typography.body.className,
  /** For supporting text */
  muted: 'text-muted-foreground',
  /** For error messages */
  error: 'text-destructive',
  /** For success messages */
  success: 'text-green-600 dark:text-green-400',
  /** For warning messages */
  warning: 'text-yellow-600 dark:text-yellow-400',
} as const;