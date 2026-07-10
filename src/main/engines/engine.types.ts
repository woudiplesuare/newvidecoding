/**
 * Common lifecycle contract implemented by every background engine.
 *
 * During the foundation phase all engines are inert stubs: they expose the real
 * surface area (start/stop/status) and log their transitions, but perform no
 * blockchain work. Future phases will fill in the `start` bodies without
 * changing the orchestration in `EngineRegistry`.
 */
export type EngineState = 'idle' | 'starting' | 'running' | 'stopping' | 'error'

export interface EngineStatus {
  name: string
  state: EngineState
  startedAt: number | null
  detail?: string
}

export interface Engine {
  readonly name: string
  start(): Promise<void>
  stop(): Promise<void>
  status(): EngineStatus
}

/** Small helper base class implementing status bookkeeping for stub engines. */
export abstract class BaseEngine implements Engine {
  abstract readonly name: string
  protected state: EngineState = 'idle'
  protected startedAt: number | null = null
  protected detail: string | undefined

  abstract start(): Promise<void>
  abstract stop(): Promise<void>

  status(): EngineStatus {
    return {
      name: this.name,
      state: this.state,
      startedAt: this.startedAt,
      detail: this.detail
    }
  }
}
