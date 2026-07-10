import { create } from 'zustand'
import type {
  CreateDeveloperInput,
  CreateTagInput,
  Developer,
  DeveloperQuery,
  Tag,
  UpdateDeveloperInput
} from '@shared/types'
import { api } from '@renderer/lib/api'

interface DeveloperState {
  developers: Developer[]
  tags: Tag[]
  query: DeveloperQuery
  loading: boolean
  error: string | null

  load: () => Promise<void>
  loadTags: () => Promise<void>
  setQuery: (patch: Partial<DeveloperQuery>) => Promise<void>
  resetQuery: () => Promise<void>

  addDeveloper: (input: CreateDeveloperInput) => Promise<Developer>
  editDeveloper: (id: number, input: UpdateDeveloperInput) => Promise<Developer>
  deleteDeveloper: (id: number) => Promise<void>
  toggleMonitoring: (id: number, enabled: boolean) => Promise<void>

  addTag: (input: CreateTagInput) => Promise<Tag>
  removeTag: (id: number) => Promise<void>
}

const DEFAULT_QUERY: DeveloperQuery = {
  search: '',
  chain: 'all',
  tier: 'all',
  monitoringEnabled: 'all',
  tagId: 'all',
  sortField: 'alphaScore',
  sortDirection: 'desc'
}

export const useDeveloperStore = create<DeveloperState>((set, get) => ({
  developers: [],
  tags: [],
  query: DEFAULT_QUERY,
  loading: false,
  error: null,

  load: async () => {
    set({ loading: true, error: null })
    try {
      const developers = await api.developers.list(get().query)
      set({ developers, loading: false })
    } catch (error) {
      set({ error: (error as Error).message, loading: false })
    }
  },

  loadTags: async () => {
    try {
      const tags = await api.tags.list()
      set({ tags })
    } catch (error) {
      set({ error: (error as Error).message })
    }
  },

  setQuery: async (patch) => {
    set({ query: { ...get().query, ...patch } })
    await get().load()
  },

  resetQuery: async () => {
    set({ query: DEFAULT_QUERY })
    await get().load()
  },

  addDeveloper: async (input) => {
    const developer = await api.developers.create(input)
    await get().load()
    return developer
  },

  editDeveloper: async (id, input) => {
    const developer = await api.developers.update(id, input)
    await get().load()
    return developer
  },

  deleteDeveloper: async (id) => {
    await api.developers.remove(id)
    await get().load()
  },

  toggleMonitoring: async (id, enabled) => {
    // Optimistic toggle for instant feedback.
    set({
      developers: get().developers.map((d) =>
        d.id === id ? { ...d, monitoringEnabled: enabled } : d
      )
    })
    try {
      await api.developers.setMonitoring(id, enabled)
      await get().load()
    } catch (error) {
      set({ error: (error as Error).message })
      await get().load()
    }
  },

  addTag: async (input) => {
    const tag = await api.tags.create(input)
    await get().loadTags()
    return tag
  },

  removeTag: async (id) => {
    await api.tags.remove(id)
    await Promise.all([get().loadTags(), get().load()])
  }
}))
