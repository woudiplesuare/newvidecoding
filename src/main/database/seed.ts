import {
  developerRepository,
  launchRepository,
  notificationRepository,
  statisticRepository,
  tagRepository
} from '@main/repositories'
import { createLogger } from '@main/lib/logger'

const log = createLogger('Seed')

const DAY = 24 * 60 * 60 * 1000

/**
 * Populate the database with representative placeholder data the first time the
 * app runs. Idempotent: if any developers already exist we skip entirely so real
 * user data is never overwritten.
 */
export function seedDatabaseIfEmpty(): void {
  if (developerRepository.count() > 0) {
    log.debug('Seed skipped — data already present')
    return
  }
  log.info('Seeding placeholder data')

  const tagAlpha = tagRepository.create({ name: 'Alpha', color: 'brand' })
  const tagSerial = tagRepository.create({ name: 'Serial Launcher', color: 'info' })
  const tagRug = tagRepository.create({ name: 'Rug Risk', color: 'negative' })
  const tagBlue = tagRepository.create({ name: 'Blue Chip', color: 'positive' })

  const now = Date.now()

  const dev1 = developerRepository.create({
    name: 'Pump Whale #1',
    primaryAddress: '7Np41oeYqPefeNQEHSv1UDhYrehxin3NStELsSKCT4K2',
    chain: 'solana',
    tier: 'trusted',
    alphaScore: 92,
    monitoringEnabled: true,
    notes: 'Consistent early launches, strong LP behaviour.',
    tagIds: [tagAlpha.id, tagBlue.id, tagSerial.id]
  })

  const dev2 = developerRepository.create({
    name: 'BaseDeployer.eth',
    primaryAddress: '0x9f3D5c2B8a1E7fD4C6b0A2e9F1c8D7b6A5e4F3c2',
    chain: 'base',
    tier: 'promising',
    alphaScore: 78,
    monitoringEnabled: true,
    notes: 'Fast-moving Base memecoin deployer.',
    tagIds: [tagAlpha.id, tagSerial.id]
  })

  const dev3 = developerRepository.create({
    name: 'Anon Sniper',
    primaryAddress: '0x1234abcd5678ef901234abcd5678ef901234abcd',
    chain: 'ethereum',
    tier: 'watch',
    alphaScore: 54,
    monitoringEnabled: false,
    notes: 'Mixed track record — watch closely.',
    tagIds: [tagSerial.id]
  })

  developerRepository.create({
    name: 'RugFactory',
    primaryAddress: '0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef',
    chain: 'bsc',
    tier: 'blacklisted',
    alphaScore: 8,
    monitoringEnabled: false,
    notes: 'Repeated liquidity pulls. Do not follow.',
    tagIds: [tagRug.id]
  })

  developerRepository.create({
    name: 'Quiet Builder',
    primaryAddress: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    chain: 'solana',
    tier: 'unrated',
    alphaScore: 41,
    monitoringEnabled: false,
    notes: null,
    tagIds: []
  })

  // Launches
  launchRepository.create({
    developerId: dev1.id,
    tokenAddress: 'So11111111111111111111111111111111111111112',
    chain: 'solana',
    name: 'Wojak Intelligence',
    symbol: 'WOJAK',
    status: 'graduated',
    marketCapUsd: 4_200_000,
    liquidityUsd: 380_000,
    alphaScore: 88,
    launchedAt: now - 2 * DAY
  })
  launchRepository.create({
    developerId: dev2.id,
    tokenAddress: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
    chain: 'base',
    name: 'Based Pepe',
    symbol: 'BPEPE',
    status: 'live',
    marketCapUsd: 950_000,
    liquidityUsd: 120_000,
    alphaScore: 74,
    launchedAt: now - 6 * 60 * 60 * 1000
  })
  launchRepository.create({
    developerId: dev3.id,
    tokenAddress: '0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2',
    chain: 'ethereum',
    name: 'Gigachad Finance',
    symbol: 'GIGA',
    status: 'detected',
    marketCapUsd: null,
    liquidityUsd: null,
    alphaScore: 61,
    launchedAt: now - 30 * 60 * 1000
  })

  // Notifications
  notificationRepository.create({
    level: 'critical',
    title: 'Trusted developer launched a token',
    body: 'Pump Whale #1 just deployed WOJAK on Solana.',
    link: '/developers',
    developerId: dev1.id
  })
  notificationRepository.create({
    level: 'success',
    title: 'New graduation detected',
    body: 'Based Pepe crossed $900k market cap.',
    link: '/statistics',
    developerId: dev2.id
  })
  notificationRepository.create({
    level: 'info',
    title: 'Welcome to Crypto Alpha Intelligence',
    body: 'Your watchlist is ready. Add developers to begin monitoring.',
    link: '/developers',
    developerId: null
  })

  // Statistics — 14 days of synthetic "launches detected" data.
  for (let i = 13; i >= 0; i--) {
    const capturedAt = now - i * DAY
    const value = Math.round(2 + Math.sin(i / 2) * 2 + Math.random() * 3)
    statisticRepository.record({ metric: 'launches.detected.daily', value, capturedAt })
  }
  for (let i = 13; i >= 0; i--) {
    const capturedAt = now - i * DAY
    const value = 60 + Math.round(Math.sin(i / 3) * 12 + Math.random() * 6)
    statisticRepository.record({ metric: 'alpha.average.daily', value, capturedAt })
  }

  log.info('Seed complete')
}
