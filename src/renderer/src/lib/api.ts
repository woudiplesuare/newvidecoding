import type { RendererApi } from '@shared/types'

/**
 * Safe accessor for the preload-exposed API. Throwing early with a clear message
 * beats a cryptic "cannot read properties of undefined" if the preload script
 * failed to load.
 */
export const api: RendererApi = new Proxy({} as RendererApi, {
  get(_target, prop: string) {
    if (typeof window === 'undefined' || !window.api) {
      throw new Error('window.api is unavailable — the preload script did not load.')
    }
    return window.api[prop as keyof RendererApi]
  }
})
