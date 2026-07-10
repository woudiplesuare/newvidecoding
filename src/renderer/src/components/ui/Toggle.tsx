import { cn } from '@renderer/lib/cn'

export interface ToggleProps {
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  'aria-label'?: string
}

/** Accessible on/off switch used for monitoring toggles and settings. */
export function Toggle({ checked, onChange, disabled, ...rest }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors no-drag',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-terminal-bg',
        checked ? 'bg-brand' : 'bg-terminal-border',
        disabled && 'cursor-not-allowed opacity-50'
      )}
      {...rest}
    >
      <span
        className={cn(
          'inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform',
          checked ? 'translate-x-4.5 translate-x-[1.15rem]' : 'translate-x-1'
        )}
      />
    </button>
  )
}
