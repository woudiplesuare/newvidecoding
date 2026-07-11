/** Presentation helpers shared across renderer components. */

const NUMBER = new Intl.NumberFormat('en-US')

/**
 * Compact USD like "$8.4K", "$17K", "$245K", "$1.2M". One decimal is kept only
 * while the scaled value is below 10, matching trading-terminal convention.
 * Unknown values render as a blank field — never a fabricated number.
 */
export function formatUsd(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—'
  const sign = value < 0 ? '-' : ''
  const abs = Math.abs(value)
  const units: Array<[number, string]> = [
    [1_000_000_000, 'B'],
    [1_000_000, 'M'],
    [1_000, 'K']
  ]
  for (const [divisor, suffix] of units) {
    if (abs >= divisor) {
      const scaled = abs / divisor
      const digits = scaled < 10 ? 1 : 0
      return `${sign}$${scaled.toFixed(digits).replace(/\.0$/, '')}${suffix}`
    }
  }
  return `${sign}$${abs.toFixed(abs < 10 ? 2 : 0)}`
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

/** Format a SOL amount like "27.9 SOL" / "0.42 SOL". Blank when unknown. */
export function formatSol(value: number | null | undefined): string {
  if (value == null) return '—'
  const digits = value >= 100 ? 0 : value >= 1 ? 1 : 3
  return `${value.toLocaleString('en-US', { maximumFractionDigits: digits })} SOL`
}

/** Format a 0..1 ratio as a percentage. Blank when unknown. */
export function formatPercent(ratio: number | null | undefined, digits = 1): string {
  if (ratio == null) return '—'
  return `${(ratio * 100).toFixed(digits)}%`
}

/** Compact duration like "850ms", "3.2s", "4m 05s", "2h 10m", "3d 4h". */
export function formatDuration(ms: number | null | undefined): string {
  if (ms == null || ms < 0 || !Number.isFinite(ms)) return '—'
  if (ms < 1000) return `${Math.round(ms)}ms`
  const seconds = ms / 1000
  if (seconds < 60) return `${seconds.toFixed(1)}s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ${String(Math.floor(seconds % 60)).padStart(2, '0')}s`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ${minutes % 60}m`
  const days = Math.floor(hours / 24)
  return `${days}d ${hours % 24}h`
}

/** Compact token amount like "1B", "793.1M". Blank when unknown. */
export function formatCompact(value: number | null | undefined): string {
  if (value == null) return '—'
  return new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumFractionDigits: 1
  }).format(value)
}
