import { notificationRepository, tagRepository } from '@main/repositories'
import { createLogger } from '@main/lib/logger'

const log = createLogger('Seed')

/**
 * First-run seed. Deliberately minimal: the app ships with **no fabricated
 * developers, launches or statistics** — every launch in the database comes
 * from the live Pump.fun feed (or, when explicitly enabled, simulation mode).
 * We only create a starter set of tags and a welcome notification.
 *
 * Idempotent: skipped entirely once any tags exist so user data is never
 * touched again.
 */
export function seedDatabaseIfEmpty(): void {
  if (tagRepository.findAll().length > 0) {
    log.debug('Seed skipped — data already present')
    return
  }
  log.info('Seeding initial data (tags + welcome notification)')

  tagRepository.create({ name: 'Alpha', color: 'brand' })
  tagRepository.create({ name: 'Serial Launcher', color: 'info' })
  tagRepository.create({ name: 'Rug Risk', color: 'negative' })
  tagRepository.create({ name: 'Blue Chip', color: 'positive' })

  notificationRepository.create({
    level: 'info',
    title: 'Welcome to Crypto Alpha Intelligence',
    body: 'Live Pump.fun monitoring starts automatically — new token launches will appear on the Launches page in real time. Add developers to build your watchlist.',
    link: '/launches',
    developerId: null
  })

  log.info('Seed complete')
}
