/**
 * Animation tokens for consistent motion design
 */

export const animation = {
  /** Duration tokens */
  duration: {
    /** 150ms - Quick transitions */
    fast: '150ms',
    /** 300ms - Standard transitions */
    normal: '300ms',
    /** 500ms - Slow transitions */
    slow: '500ms',
    /** 1000ms - Very slow transitions */
    slower: '1000ms',
  },
  
  /** Easing functions */
  easing: {
    /** Default easing curve */
    default: 'cubic-bezier(0.4, 0, 0.2, 1)',
    /** Ease in curve */
    in: 'cubic-bezier(0.4, 0, 1, 1)',
    /** Ease out curve */
    out: 'cubic-bezier(0, 0, 0.2, 1)',
    /** Ease in-out curve */
    inOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
    /** Spring effect */
    spring: 'cubic-bezier(0.175, 0.885, 0.32, 1.275)',
  },
  
  /** Tailwind animation classes */
  classes: {
    /** Smooth hover effect */
    smoothHover: 'transition-all duration-300 ease-in-out',
    /** Fast interaction feedback */
    fastTransition: 'transition-all duration-150 ease-out',
    /** Loading spinner */
    spin: 'animate-spin',
    /** Pulse effect */
    pulse: 'animate-pulse',
    /** Fade in */
    fadeIn: 'animate-in fade-in duration-300',
    /** Fade out */
    fadeOut: 'animate-out fade-out duration-300',
    /** Slide up */
    slideUp: 'animate-in slide-in-from-bottom duration-300',
    /** Slide down */
    slideDown: 'animate-in slide-in-from-top duration-300',
  },
} as const;

export type AnimationDuration = keyof typeof animation.duration;
export type AnimationEasing = keyof typeof animation.easing;

// Ocean theme animations
export const oceanAnimations = {
  /** Gentle floating effect */
  float: `
    @keyframes float {
      0%, 100% { transform: translateY(0px); }
      50% { transform: translateY(-10px); }
    }
    animation: float 3s ease-in-out infinite;
  `,
  
  /** Wave motion */
  wave: `
    @keyframes wave {
      0%, 100% { transform: translateX(0) translateY(0); }
      25% { transform: translateX(-5px) translateY(-5px); }
      50% { transform: translateX(0) translateY(-10px); }
      75% { transform: translateX(5px) translateY(-5px); }
    }
    animation: wave 4s ease-in-out infinite;
  `,
  
  /** Swimming motion */
  swim: `
    @keyframes swim {
      0% { transform: translateX(-100%); }
      100% { transform: translateX(calc(100% + 100vw)); }
    }
    animation: swim 30s linear infinite;
  `,
  
  /** Drift effect */
  drift: `
    @keyframes drift {
      0%, 100% { transform: translateX(0) translateY(0) rotate(0deg); }
      33% { transform: translateX(30px) translateY(-20px) rotate(5deg); }
      66% { transform: translateX(-20px) translateY(10px) rotate(-3deg); }
    }
    animation: drift 20s ease-in-out infinite;
  `,
} as const;