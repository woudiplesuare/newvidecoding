import type { HTMLAttributes, ThHTMLAttributes } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { cn } from '@renderer/lib/cn'

export function Table({ className, ...props }: HTMLAttributes<HTMLTableElement>) {
  return (
    <div className="w-full overflow-x-auto">
      <table className={cn('w-full border-collapse text-left', className)} {...props} />
    </div>
  )
}

export function Thead({ className, ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead
      className={cn(
        'sticky top-0 z-10 border-b border-terminal-border bg-terminal-surface',
        className
      )}
      {...props}
    />
  )
}

export function Tbody({ className, ...props }: HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={cn('divide-y divide-terminal-border', className)} {...props} />
}

export function Tr({ className, ...props }: HTMLAttributes<HTMLTableRowElement>) {
  return <tr className={cn('transition-colors hover:bg-terminal-elevated/50', className)} {...props} />
}

export function Th({ className, ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      className={cn(
        'px-3 py-2.5 text-2xs font-semibold uppercase tracking-wider text-content-muted',
        className
      )}
      {...props}
    />
  )
}

export function Td({ className, ...props }: HTMLAttributes<HTMLTableCellElement>) {
  return <td className={cn('px-3 py-2.5 text-sm text-content-secondary', className)} {...props} />
}

interface SortableThProps extends ThHTMLAttributes<HTMLTableCellElement> {
  active: boolean
  direction: 'asc' | 'desc'
  onSort: () => void
}

/** A clickable header cell that shows the current sort state. */
export function SortableTh({
  active,
  direction,
  onSort,
  className,
  children,
  ...props
}: SortableThProps) {
  return (
    <Th className={cn('cursor-pointer select-none', className)} onClick={onSort} {...props}>
      <span className={cn('inline-flex items-center gap-1', active && 'text-brand')}>
        {children}
        {active ? (
          direction === 'asc' ? (
            <ArrowUp size={12} />
          ) : (
            <ArrowDown size={12} />
          )
        ) : (
          <ArrowUpDown size={12} className="opacity-40" />
        )}
      </span>
    </Th>
  )
}
