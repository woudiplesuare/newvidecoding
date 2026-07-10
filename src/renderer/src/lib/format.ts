/** Presentation helpers shared across renderer components. */

const USD = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 2
})

const NUMBER = new Intl.NumberFormat('en-US')

export function formatUsd(value: number | null | undefined): string {
  if (value == null) return '—'
  return USD.format(value)
}

export function formatNumber(value: number | null | undefined): string {
  if (value == null) return '—'
  return NUMBER.format(value)
}

/** Truncate a long on-chain address to `0x1234…abcd`. */
export function shortenAddress(address: string, lead = 4, tail = 4): string {
  if (address.length <= lead + tail + 1) return address
  return `${address.slice(0, lead)}…${address.slice(-tail)}`
}

/** Relative time like "3m ago", "5h ago", "2d ago". */
export function timeAgo(epochMs: number): string {
  const seconds = Math.floor((Date.now() - epochMs) / 1000)
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}d ago`
  return new Date(epochMs).toLocaleDateString()
}

export function formatDateTime(epochMs: number): string {
  return new Date(epochMs).toLocaleString()
}

/** Clamp + format an alpha score for display. */
export function formatScore(score: number): string {
  return Math.round(score).toString()
}
