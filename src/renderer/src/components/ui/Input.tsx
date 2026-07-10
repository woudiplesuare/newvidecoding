import {
  forwardRef,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes
} from 'react'
import { cn } from '@renderer/lib/cn'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  icon?: ReactNode
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, icon, ...props }, ref) => (
    <div className="relative flex items-center">
      {icon && (
        <span className="pointer-events-none absolute left-3 text-content-muted">{icon}</span>
      )}
      <input
        ref={ref}
        className={cn(
          'h-9 w-full rounded-md border border-terminal-border bg-terminal-bg px-3 text-sm text-content-primary',
          'placeholder:text-content-muted transition-colors',
          'focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand',
          'disabled:cursor-not-allowed disabled:opacity-50',
          icon && 'pl-9',
          className
        )}
        {...props}
      />
    </div>
  )
)

Input.displayName = 'Input'

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      'w-full rounded-md border border-terminal-border bg-terminal-bg px-3 py-2 text-sm text-content-primary',
      'placeholder:text-content-muted transition-colors resize-none',
      'focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand',
      className
    )}
    {...props}
  />
))

Textarea.displayName = 'Textarea'
