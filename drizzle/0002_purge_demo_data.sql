-- Data-integrity cleanup: remove every placeholder/demo row so the database
-- contains only launches that originate from real on-chain transactions.
--
-- 1. Launches. Every launch recorded from the live Pump.fun feed carries the
--    transaction signature of its create instruction. Rows without a
--    signature can only come from the legacy first-run seed or the removed
--    simulation provider, and no live provider has ever existed for
--    non-Solana chains — both categories are fabricated.
DELETE FROM `launches` WHERE `signature` IS NULL OR `chain` <> 'solana';--> statement-breakpoint
-- 2. The five developers fabricated by the legacy first-run seed (matched on
--    the exact name + address pairs the old seed hardcoded, so user-created
--    entries are never touched). Tag joins cascade; launch/notification
--    references are set NULL by the existing FK rules.
DELETE FROM `developers` WHERE (`name` = 'Pump Whale #1' AND `primary_address` = '7Np41oeYqPefeNQEHSv1UDhYrehxin3NStELsSKCT4K2') OR (`name` = 'BaseDeployer.eth' AND `primary_address` = '0x9f3D5c2B8a1E7fD4C6b0A2e9F1c8D7b6A5e4F3c2') OR (`name` = 'Anon Sniper' AND `primary_address` = '0x1234abcd5678ef901234abcd5678ef901234abcd') OR (`name` = 'RugFactory' AND `primary_address` = '0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef') OR (`name` = 'Quiet Builder' AND `primary_address` = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v');--> statement-breakpoint
-- 3. Recompute the denormalised launch counters from the surviving rows so no
--    developer keeps credit for purged synthetic launches.
UPDATE `developers` SET `launch_count` = (SELECT COUNT(*) FROM `launches` WHERE `launches`.`developer_id` = `developers`.`id`);--> statement-breakpoint
-- 4. Audit-log entries for launches that no longer exist (i.e. the purged
--    fabricated ones).
DELETE FROM `history` WHERE `action` = 'launch.detected' AND `entity_type` = 'launch' AND `entity_id` NOT IN (SELECT `id` FROM `launches`);--> statement-breakpoint
-- 5. The synthetic 14-day statistic series written by the legacy seed. These
--    metrics are now computed live from the launches table.
DELETE FROM `statistics` WHERE `metric` IN ('launches.detected.daily', 'alpha.average.daily');--> statement-breakpoint
-- 6. Notifications fabricated by the legacy seed…
DELETE FROM `notifications` WHERE (`title` = 'Trusted developer launched a token' AND `body` = 'Pump Whale #1 just deployed WOJAK on Solana.') OR (`title` = 'New graduation detected' AND `body` = 'Based Pepe crossed $900k market cap.');--> statement-breakpoint
-- …and launch alerts that reference a launch that no longer exists (every
-- launch notification body embeds "launched <name> (<symbol>)", so alerts for
-- surviving real launches are preserved).
DELETE FROM `notifications` WHERE (`title` LIKE 'New launch: %' OR `title` LIKE 'High-alpha launch: %') AND NOT EXISTS (SELECT 1 FROM `launches` `l` WHERE instr(`notifications`.`body`, 'launched ' || `l`.`name` || ' (' || `l`.`symbol` || ')') > 0);--> statement-breakpoint
-- 7. The retired simulation-mode flag. Databases created before live mode
--    shipped have `true` persisted here, which silently kept the synthetic
--    feed running after upgrade — the root cause of mixed real/fake data.
DELETE FROM `settings` WHERE `key` = 'simulationEnabled';
