/**
 * Spacing tokens for consistent spacing throughout the application
 * Based on 8px grid system
 */

export const spacing = {
  /** 0px */
  none: '0',
  /** 4px - Tight spacing between related elements */
  xs: '0.25rem',
  /** 8px - Icon and text spacing */
  sm: '0.5rem',
  /** 16px - Component internal padding */
  md: '1rem',
  /** 24px - Section spacing */
  lg: '1.5rem',
  /** 32px - Major section spacing */
  xl: '2rem',
  /** 48px - Page margin */
  '2xl': '3rem',
  /** 64px - Large section separation */
  '3xl': '4rem',
} as const;

export type SpacingKey = keyof typeof spacing;
export type SpacingValue = typeof spacing[SpacingKey];

// Tailwind utility classes for spacing
export const spacingClasses = {
  padding: {
    none: 'p-0',
    xs: 'p-1',
    sm: 'p-2',
    md: 'p-4',
    lg: 'p-6',
    xl: 'p-8',
    '2xl': 'p-12',
    '3xl': 'p-16',
  },
  margin: {
    none: 'm-0',
    xs: 'm-1',
    sm: 'm-2',
    md: 'm-4',
    lg: 'm-6',
    xl: 'm-8',
    '2xl': 'm-12',
    '3xl': 'm-16',
  },
  gap: {
    none: 'gap-0',
    xs: 'gap-1',
    sm: 'gap-2',
    md: 'gap-4',
    lg: 'gap-6',
    xl: 'gap-8',
    '2xl': 'gap-12',
    '3xl': 'gap-16',
  },
} as const;