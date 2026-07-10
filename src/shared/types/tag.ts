/**
 * A user-defined tag that can be attached to developers (many-to-many). Tags
 * power quick filtering on the Developers page.
 */
export interface Tag {
  id: number
  name: string
  /** Tailwind-friendly colour token, e.g. "brand" | "positive". */
  color: string
  createdAt: number
}

export interface CreateTagInput {
  name: string
  color?: string
}

export interface UpdateTagInput {
  name?: string
  color?: string
}
