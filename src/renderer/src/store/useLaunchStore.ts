import { create } from 'zustand'
import type { Launch } from '@shared/types'
import { api } from '@renderer/lib/api'

interface LaunchState {
  launches: Launch[]
  loading: boolean
  error: string | null
  load: () => Promise<void>
  /** Insert a launch pushed from the main process at the top of the feed. */
  prepend: (launch: Launch) => void
  /** Merge market/status refreshes pushed by the market-data engine. */
  applyUpdates: (updates: Launch[]) => void
  /** Force an on-demand bonding-curve refresh for one launch. */
  refreshMarket: (id: number) => Promise<void>
}

const MAX_FEED = 200

export const useLaunchStore = create<LaunchState>((set, get) => ({
  launches: [],
  loading: false,
  error: null,

  load: async () => {
    set({ loading: true, error: null })
    try {
      const launches = await api.launches.list(200)
      set({ launches, loading: false })
    } catch (error) {
      set({ error: (error as Error).message, loading: false })
    }
  },

  prepend: (launch) => {
    const current = get().launches
    // Guard against duplicates if a reload races with a push event.
    if (current.some((l) => l.id === launch.id)) return
    set({ launches: [launch, ...current].slice(0, MAX_FEED) })
  },

  applyUpdates: (updates) => {
    if (updates.length === 0) return
    const byId = new Map(updates.map((u) => [u.id, u]))
    set({
      launches: get().launches.map((l) => {
        const update = byId.get(l.id)
        // Preserve list-join extras (developerName) the update payload lacks.
        return update ? { ...update, developerName: l.developerName } : l
      })
    })
  },

  refreshMarket: async (id) => {
    try {
      const updated = await api.launches.refreshMarket(id)
      if (updated) get().applyUpdates([updated])
    } catch {
      // Non-fatal: the row simply keeps its last known market state.
    }
  }
}))
