// Admin Design System - Calm Al-Itqan emerald-and-gold glass styling
export const adminColors = {
  primary: {
    DEFAULT: '#0D4D2F',
    light: '#1A7A4A',
    dark: '#07311E',
    50: '#F4F9F6',
    100: '#E2F1E9',
    500: '#146941',
    600: '#0D4D2F',
    700: '#093822',
  },
  gold: {
    DEFAULT: '#C9A84C',
    light: '#F3E3AD',
    dark: '#9C7A27',
  },
  success: {
    DEFAULT: '#10B981',
    light: '#34D399',
    dark: '#059669',
    50: '#ECFDF5',
    100: '#D1FAE5',
  },
  warning: {
    DEFAULT: '#D97706',
    light: '#FBBF24',
    dark: '#B45309',
    50: '#FFFBEB',
    100: '#FEF3C7',
  },
  error: {
    DEFAULT: '#DC2626',
    light: '#F87171',
    dark: '#B91C1C',
    50: '#FEF2F2',
    100: '#FEE2E2',
  },
  gray: {
    50: '#F4F9F6',
    100: '#EAF2EE',
    200: '#D6E4DC',
    300: '#BDD0C6',
    400: '#8CA397',
    500: '#527060',
    600: '#355846',
    700: '#214231',
    800: '#0F2E20',
    900: '#071D13',
  },
};

export const adminSpacing = {
  xs: '0.25rem',    // 4px
  sm: '0.5rem',     // 8px
  md: '1rem',       // 16px
  lg: '1.5rem',     // 24px
  xl: '2rem',       // 32px
  '2xl': '3rem',    // 48px
  '3xl': '4rem',    // 64px
};

export const adminTypography = {
  fontFamily: {
    sans: ['Inter', 'system-ui', 'sans-serif'],
    arabic: ['Noto Sans Arabic', 'system-ui', 'sans-serif'],
  },
  fontSize: {
    xs: ['0.75rem', { lineHeight: '1rem' }],
    sm: ['0.875rem', { lineHeight: '1.25rem' }],
    base: ['1rem', { lineHeight: '1.5rem' }],
    lg: ['1.125rem', { lineHeight: '1.75rem' }],
    xl: ['1.25rem', { lineHeight: '1.75rem' }],
    '2xl': ['1.5rem', { lineHeight: '2rem' }],
    '3xl': ['1.875rem', { lineHeight: '2.25rem' }],
  },
};

export const adminShadows = {
  sm: '0 1px 2px 0 rgba(7, 49, 30, 0.06)',
  md: '0 6px 16px -4px rgba(7, 49, 30, 0.08), 0 2px 4px -1px rgba(7, 49, 30, 0.04)',
  lg: '0 14px 28px -6px rgba(7, 49, 30, 0.12), 0 4px 10px -2px rgba(7, 49, 30, 0.05)',
  xl: '0 22px 40px -10px rgba(7, 49, 30, 0.18), 0 10px 14px -6px rgba(7, 49, 30, 0.08)',
};

export const adminTransitions = {
  fast: '150ms ease-in-out',
  normal: '200ms ease-in-out',
  slow: '300ms ease-in-out',
};

// Tailwind classes for calm, high-readability frosted emerald-and-gold glass patterns
export const adminClasses = {
  card: 'bg-white/95 dark:bg-[#0C241A]/90 backdrop-blur-md rounded-2xl border border-[#0D4D2F]/15 dark:border-[#C9A84C]/25 shadow-sm',
  cardHeader: 'px-6 py-4 border-b border-[#0D4D2F]/10 dark:border-[#C9A84C]/20',
  cardBody: 'p-6',
  cardFooter: 'px-6 py-4 border-t border-[#0D4D2F]/10 dark:border-[#C9A84C]/20 bg-[#F4F9F6]/80 dark:bg-[#071B12]/60 rounded-b-2xl',
  
  button: {
    primary: 'px-4 py-2 bg-[#0D4D2F] hover:bg-[#146941] text-white rounded-xl font-medium transition-colors shadow-sm focus:outline-none focus:ring-2 focus:ring-[#0D4D2F]/35 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-[#DFC260]/45 dark:focus:ring-offset-[#0C241A]',
    secondary: 'px-4 py-2 bg-white/95 dark:bg-[#0F2E21]/90 border border-[#0D4D2F]/20 dark:border-[#C9A84C]/30 text-[#0D3521] dark:text-[#E8F1EC] hover:bg-[#F4F9F6] dark:hover:bg-[#153D2C] rounded-xl font-medium transition-colors',
    danger: 'px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl font-medium transition-colors shadow-sm focus:outline-none focus:ring-2 focus:ring-red-500/40 focus:ring-offset-2',
    ghost: 'px-4 py-2 text-[#28523D] dark:text-[#C8D9CF] hover:bg-[#0D4D2F]/10 dark:hover:bg-white/10 rounded-xl font-medium transition-colors',
  },
  
  input: 'w-full px-4 py-2 border border-[#0D4D2F]/20 dark:border-[#C9A84C]/25 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D4D2F]/25 focus:border-[#C9A84C] bg-white/95 dark:bg-[#092117]/95 text-[#0D3521] dark:text-[#F4F9F6] placeholder:text-[#527060]/70 dark:placeholder:text-[#8FA89A]/70 transition-colors',
  select: 'w-full px-4 py-2 border border-[#0D4D2F]/20 dark:border-[#C9A84C]/25 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0D4D2F]/25 focus:border-[#C9A84C] bg-white/95 dark:bg-[#092117]/95 text-[#0D3521] dark:text-[#F4F9F6] transition-colors',
  
  table: {
    container: 'overflow-x-auto rounded-2xl border border-[#0D4D2F]/15 dark:border-[#C9A84C]/25 bg-white/95 dark:bg-[#0C241A]/90 backdrop-blur-md shadow-sm',
    table: 'w-full text-left border-collapse',
    thead: 'bg-[#F4F9F6]/90 dark:bg-[#071C13]/85 border-b border-[#0D4D2F]/15 dark:border-[#C9A84C]/20',
    th: 'px-6 py-3.5 text-xs font-semibold text-[#355846] dark:text-[#C8D9CF] uppercase tracking-wider',
    tbody: 'divide-y divide-[#0D4D2F]/10 dark:divide-[#C9A84C]/15 bg-white/85 dark:bg-transparent',
    td: 'px-6 py-4 text-sm text-[#0D3521] dark:text-[#F4F9F6] tabular-nums',
    tr: 'hover:bg-[#F4F9F6]/80 dark:hover:bg-[#133828]/55 transition-colors',
  },
  
  badge: {
    default: 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#EAF2EE] text-[#28523D] dark:bg-[#163829] dark:text-[#C8D9CF]',
    success: 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    warning: 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    error: 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
    primary: 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#E2F1E9] text-[#0D4D2F] border border-[#0D4D2F]/15 dark:bg-[#C9A84C]/20 dark:text-[#F3E3AD] dark:border-[#C9A84C]/30',
  },
  
  modal: {
    overlay: 'fixed inset-0 bg-[#051B11]/60 backdrop-blur-sm z-50 flex items-center justify-center p-4',
    container: 'bg-white/95 dark:bg-[#0C241A]/95 backdrop-blur-xl rounded-2xl border border-[#0D4D2F]/15 dark:border-[#C9A84C]/25 shadow-2xl max-w-lg w-full max-h-[90vh] overflow-hidden',
    header: 'px-6 py-4 border-b border-[#0D4D2F]/10 dark:border-[#C9A84C]/20 flex items-center justify-between',
    body: 'px-6 py-4 overflow-y-auto',
    footer: 'px-6 py-4 border-t border-[#0D4D2F]/10 dark:border-[#C9A84C]/20 bg-[#F4F9F6]/85 dark:bg-[#071B12]/70 flex justify-end gap-3',
  },
};

// Status colors mapping
export const statusColors: Record<string, string> = {
  default: adminClasses.badge.default,
  active: adminClasses.badge.success,
  pending: adminClasses.badge.warning,
  under_review: 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-sky-100 text-sky-800 dark:bg-sky-900/35 dark:text-sky-300',
  deferred: 'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#F7EED3] text-[#7A5E14] dark:bg-[#C9A84C]/20 dark:text-[#F3E3AD]',
  inactive: adminClasses.badge.default,
  suspended: adminClasses.badge.error,
  rejected: adminClasses.badge.error,
  approved: adminClasses.badge.success,
  completed: adminClasses.badge.success,
  enrolled: adminClasses.badge.primary,
  draft: adminClasses.badge.default,
  published: adminClasses.badge.success,
  archived: adminClasses.badge.default,
};

// Responsive breakpoints
export const breakpoints = {
  sm: '640px',
  md: '768px',
  lg: '1024px',
  xl: '1280px',
  '2xl': '1536px',
};

// Animation variants for Framer Motion
export const fadeInUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -20 },
  transition: { duration: 0.3, ease: 'easeOut' },
};

export const staggerContainer = {
  animate: {
    transition: {
      staggerChildren: 0.1,
    },
  },
};

export const scaleIn = {
  initial: { opacity: 0, scale: 0.95 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.95 },
  transition: { duration: 0.2 },
};
