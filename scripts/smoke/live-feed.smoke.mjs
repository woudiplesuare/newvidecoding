/**
 * Live smoke test: connect to Solana mainnet and print real Pump.fun token
 * launches as they happen, using the exact production decoder.
 *
 * Requires outbound network access to a Solana RPC endpoint.
 *
 * Run: npm run smoke:live                       (public RPC)
 *      SOLANA_RPC_URL=https://... npm run smoke:live   (custom RPC)
 */
import { Connection, PublicKey } from '@solana/web3.js'
import { loadDecoder } from './lib.mjs'

const { decodeCreateEventsFromLogs, PUMP_FUN_PROGRAM_ID } = await loadDecoder()

const rpcUrl = process.env.SOLANA_RPC_URL ?? 'https://api.mainnet-beta.solana.com'
const durationMs = Number(process.env.SMOKE_DURATION_MS ?? 60_000)

console.log(`Connecting to ${rpcUrl}`)
const connection = new Connection(rpcUrl, { commitment: 'confirmed' })

const slot = await connection.getSlot()
console.log(`RPC reachable — current slot ${slot}`)
console.log(`Listening for Pump.fun launches for ${Math.round(durationMs / 1000)}s…\n`)

let launches = 0
let txSeen = 0

const subId = connection.onLogs(
  new PublicKey(PUMP_FUN_PROGRAM_ID),
  (logs) => {
    txSeen++
    if (logs.err) return
    for (const event of decodeCreateEventsFromLogs(logs.logs)) {
      launches++
      console.log(
        [
          `🚀 LAUNCH #${launches}`,
          `   name:      ${event.name} (${event.symbol})`,
          `   mint:      ${event.mint}`,
          `   creator:   ${event.creator}`,
          `   signature: ${logs.signature}`,
          `   time:      ${new Date(event.timestamp).toISOString()}`,
          `   metadata:  ${event.uri}`
        ].join('\n')
      )
    }
  },
  'confirmed'
)

setTimeout(async () => {
  await connection.removeOnLogsListener(subId).catch(() => {})
  console.log(`\nDone. Observed ${txSeen} Pump.fun transactions, ${launches} real launches.`)
  if (launches === 0 && txSeen === 0) {
    console.error('No traffic observed — the RPC endpoint may not support logsSubscribe.')
    process.exit(1)
  }
  process.exit(0)
}, durationMs)
