/**
 * External explorer / trading-terminal URL builders. All links are opened via
 * the main process (`setWindowOpenHandler` → `shell.openExternal`), so plain
 * anchors with `target="_blank"` are safe to use in the renderer.
 */

/** Solana chain id used by BullX terminal URLs. */
const BULLX_SOLANA_CHAIN_ID = '1399811149'

export function pumpFunTokenUrl(mint: string): string {
  return `https://pump.fun/coin/${mint}`
}

export function solscanTokenUrl(mint: string): string {
  return `https://solscan.io/token/${mint}`
}

export function solscanTxUrl(signature: string): string {
  return `https://solscan.io/tx/${signature}`
}

export function solscanAccountUrl(address: string): string {
  return `https://solscan.io/account/${address}`
}

export function gmgnTokenUrl(mint: string): string {
  return `https://gmgn.ai/sol/token/${mint}`
}

export function bullxTokenUrl(mint: string): string {
  return `https://bullx.io/terminal?chainId=${BULLX_SOLANA_CHAIN_ID}&address=${mint}`
}
