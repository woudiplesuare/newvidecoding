/* eslint-disable no-console */

/**
 * Minimal structured logger for the main process. Kept dependency-free during
 * the foundation phase; can later be swapped for `electron-log` or piped to a
 * file transport without changing call sites.
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error'

const LEVEL_ORDER: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40
}

const MIN_LEVEL: LogLevel = process.env.NODE_ENV === 'production' ? 'info' : 'debug'

function emit(level: LogLevel, scope: string, message: string, meta?: unknown): void {
  if (LEVEL_ORDER[level] < LEVEL_ORDER[MIN_LEVEL]) return
  const stamp = new Date().toISOString()
  const prefix = `${stamp} [${level.toUpperCase()}] (${scope})`
  const args: unknown[] = [prefix, message]
  if (meta !== undefined) args.push(meta)
  switch (level) {
    case 'error':
      console.error(...args)
      break
    case 'warn':
      console.warn(...args)
      break
    default:
      console.log(...args)
  }
}

export interface Logger {
  debug(message: string, meta?: unknown): void
  info(message: string, meta?: unknown): void
  warn(message: string, meta?: unknown): void
  error(message: string, meta?: unknown): void
}

/** Create a namespaced logger, e.g. `createLogger('DeveloperService')`. */
export function createLogger(scope: string): Logger {
  return {
    debug: (message, meta) => emit('debug', scope, message, meta),
    info: (message, meta) => emit('info', scope, message, meta),
    warn: (message, meta) => emit('warn', scope, message, meta),
    error: (message, meta) => emit('error', scope, message, meta)
  }
}
