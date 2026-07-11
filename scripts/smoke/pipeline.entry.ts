/**
 * Bundle entry for the pipeline smoke test: re-exports the exact production
 * modules that make up detect → score → persist → creator intelligence.
 */
export { initDatabase, closeDatabase } from '../../src/main/database/client'
export { runMigrations } from '../../src/main/database/migrate'
export { settingsService } from '../../src/main/services/settings.service'
export { launchService } from '../../src/main/services/launch.service'
export { creatorService } from '../../src/main/services/creator.service'
export { launchRepository } from '../../src/main/repositories'
