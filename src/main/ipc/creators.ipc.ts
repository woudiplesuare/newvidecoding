import { IPC } from '@shared/types'
import { CHAINS, type Chain } from '@shared/constants'
import { creatorService } from '@main/services/creator.service'
import { handle } from './handler'

function assertChain(chain: string): Chain {
  if (!(CHAINS as readonly string[]).includes(chain)) {
    throw new Error(`Unsupported chain: ${chain}`)
  }
  return chain as Chain
}

export function registerCreatorHandlers(): void {
  handle(IPC.creators.stats, (_e, address: string, chain: string) =>
    creatorService.getStats(address, assertChain(chain))
  )
  handle(IPC.creators.launches, (_e, address: string, chain: string, limit?: number) =>
    creatorService.getRecentLaunches(address, assertChain(chain), limit)
  )
}
