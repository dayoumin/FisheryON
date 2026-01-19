/**
 * Color tokens extending the existing CSS variable system
 * These map to the CSS variables defined in globals.css
 */

export const colors = {
  /** Background colors */
  background: {
    primary: 'hsl(var(--background))',
    secondary: 'hsl(var(--secondary))',
    muted: 'hsl(var(--muted))',
    card: 'hsl(var(--card))',
    popover: 'hsl(var(--popover))',
  },
  
  /** Foreground colors */
  foreground: {
    primary: 'hsl(var(--foreground))',
    secondary: 'hsl(var(--secondary-foreground))',
    muted: 'hsl(var(--muted-foreground))',
    card: 'hsl(var(--card-foreground))',
    popover: 'hsl(var(--popover-foreground))',
  },
  
  /** Semantic colors */
  semantic: {
    primary: 'hsl(var(--primary))',
    primaryForeground: 'hsl(var(--primary-foreground))',
    destructive: 'hsl(var(--destructive))',
    destructiveForeground: 'hsl(var(--destructive-foreground))',
    success: 'rgb(34, 197, 94)', // green-500
    successDark: 'rgb(74, 222, 128)', // green-400
    warning: 'rgb(245, 158, 11)', // amber-500
    warningDark: 'rgb(251, 191, 36)', // amber-400
    info: 'rgb(59, 130, 246)', // blue-500
    infoDark: 'rgb(96, 165, 250)', // blue-400
  },
  
  /** Ocean theme colors */
  ocean: {
    shallow: '#e3f2fd', // blue-50
    mid: '#90caf9', // blue-300
    deep: '#1976d2', // blue-700
    coral: '#ff7043', // deep-orange-400
    sand: '#fdd835', // yellow-600
    foam: 'rgba(255, 255, 255, 0.9)',
  },
  
  /** Border colors */
  border: {
    default: 'hsl(var(--border))',
    input: 'hsl(var(--input))',
    ring: 'hsl(var(--ring))',
  },
} as const;

// Tailwind utility classes for common color combinations
export const colorClasses = {
  /** Status indicators */
  status: {
    valid: 'text-green-600 dark:text-green-400',
    invalid: 'text-destructive',
    warning: 'text-yellow-600 dark:text-yellow-400',
    info: 'text-blue-600 dark:text-blue-400',
  },
  
  /** Background variants */
  background: {
    glass: 'bg-white/85 dark:bg-gray-900/85 backdrop-blur-md',
    glassDark: 'bg-gray-900/90 backdrop-blur-md',
    ocean: 'bg-gradient-to-br from-blue-50 via-blue-100 to-blue-200',
    oceanDark: 'bg-gradient-to-br from-blue-900 via-blue-800 to-blue-900',
  },
  
  /** Interactive states */
  interactive: {
    hover: 'hover:bg-accent hover:text-accent-foreground',
    active: 'active:scale-[0.98]',
    focus: 'focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
    disabled: 'disabled:pointer-events-none disabled:opacity-50',
  },
} as const;