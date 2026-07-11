/**
 * External trading/explorer link builders shared by the renderer (to render
 * the buttons) and the main process (to whitelist what `openExternal` may
 * launch). Keeping both sides on one module guarantees every link the UI
 * offers is also allowed to open — and nothing else is.
 */

/** Hosts the main process will open in the default browser. */
export const ALLOWED_EXTERNAL_HOSTS = [
  'pump.fun',
  'solscan.io',
  'gmgn.ai',
  'bullx.io',
  'photon-sol.tinyastro.io'
] as const

/** Solana chain id used by BullX terminal URLs. */
const BULLX_SOLANA_CHAIN_ID = '1399811149'

export const externalLinks = {
  pumpFunCoin: (mint: string) => `https://pump.fun/coin/${mint}`,
  pumpFunProfile: (wallet: string) => `https://pump.fun/profile/${wallet}`,
  solscanToken: (mint: string) => `https://solscan.io/token/${mint}`,
  solscanAccount: (address: string) => `https://solscan.io/account/${address}`,
  solscanTx: (signature: string) => `https://solscan.io/tx/${signature}`,
  gmgnToken: (mint: string) => `https://gmgn.ai/sol/token/${mint}`,
  bullxToken: (mint: string) =>
    `https://bullx.io/terminal?chainId=${BULLX_SOLANA_CHAIN_ID}&address=${mint}`,
  photonToken: (mint: string) => `https://photon-sol.tinyastro.io/en/lp/${mint}`
}

/** True when the URL is https and points at a whitelisted host. */
export function isAllowedExternalUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:') return false
    return (ALLOWED_EXTERNAL_HOSTS as readonly string[]).includes(parsed.hostname)
  } catch {
    return false
  }
}
