/**
 * Central export for all design tokens
 */

export * from './spacing';
export * from './typography';
export * from './animation';
export * from './colors';

// Composite tokens for common patterns
export const tokens = {
  /** Card styles */
  card: {
    base: 'rounded-lg border bg-card text-card-foreground shadow-sm',
    glass: 'rounded-lg border bg-white/85 dark:bg-gray-900/85 backdrop-blur-md shadow-sm',
    hover: 'transition-all duration-300 hover:shadow-md hover:scale-[1.02]',
  },
  
  /** Button styles */
  button: {
    base: 'inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
    sizes: {
      sm: 'h-9 px-3',
      md: 'h-10 px-4 py-2',
      lg: 'h-11 px-8',
    },
  },
  
  /** Form elements */
  form: {
    label: 'text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70',
    input: 'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
    error: 'text-sm text-destructive mt-1',
    helpText: 'text-sm text-muted-foreground mt-1',
  },
  
  /** Layout patterns */
  layout: {
    container: 'container mx-auto px-4 sm:px-6 lg:px-8',
    section: 'py-8 sm:py-12 lg:py-16',
    stack: 'flex flex-col gap-4',
    grid: 'grid gap-4',
  },
} as const;