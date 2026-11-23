import type { DatabaseSync } from 'node:sqlite';

export function installConfigurationDecisionTables(database: DatabaseSync) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS configuration_device_decisions (
      device_id TEXT NOT NULL,
      action_id TEXT NOT NULL,
      fingerprint TEXT NOT NULL,
      receipt TEXT NOT NULL CHECK (json_valid(receipt)),
      PRIMARY KEY (device_id, action_id)
    );
  `);
}
