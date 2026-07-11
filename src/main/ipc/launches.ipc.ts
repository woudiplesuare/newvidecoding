import { IPC } from '@shared/types'
import { launchService } from '@main/services'
import { marketDataEngine } from '@main/engines/market/market-data.engine'
import { handle } from './handler'

export function registerLaunchHandlers(): void {
  handle(IPC.launches.list, (_e, limit?: number) => launchService.list(limit))
  handle(IPC.launches.refreshMarket, (_e, id: number) => marketDataEngine.refreshLaunch(id))
}
