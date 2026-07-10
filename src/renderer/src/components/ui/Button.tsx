import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cn } from '@renderer/lib/cn'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline'
type Size = 'sm' | 'md' | 'lg' | 'icon'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
}

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-brand text-terminal-overlay hover:bg-brand/90 focus-visible:ring-brand font-semibold',
  secondary:
    'bg-terminal-elevated text-content-primary hover:bg-terminal-elevated/70 border border-terminal-border',
  ghost: 'text-content-secondary hover:text-content-primary hover:bg-terminal-elevated',
  danger: 'bg-negative text-white hover:bg-negative/90 focus-visible:ring-negative font-semibold',
  outline:
    'border border-terminal-border text-content-primary hover:border-brand hover:text-brand bg-transparent'
}

const SIZES: Record<Size, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5',
  md: 'h-9 px-4 text-sm gap-2',
  lg: 'h-11 px-6 text-base gap-2',
  icon: 'h-9 w-9'
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'secondary', size = 'md', ...props }, ref) => (
    <button
      ref={ref}
      className={cn(
        'inline-flex items-center justify-center rounded-md transition-colors duration-150',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-terminal-bg',
        'disabled:pointer-events-none disabled:opacity-50 no-drag',
        VARIANTS[variant],
        SIZES[size],
        className
      )}
      {...props}
    />
  )
)

Button.displayName = 'Button'
