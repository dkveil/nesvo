import { randomUUID } from 'node:crypto';
import { mkdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { schemaMigrations } from './schema.ts';

export const DATABASE_FILE = 'nesvo-next.sqlite';

export type Migration = {
  version: number;
  up: (database: DatabaseSync) => void;
};

export class NewerDatabaseError extends Error {
  readonly found: number;
  readonly supported: number;

  constructor(path: string, found: number, supported: number) {
    super(
      `Database ${path} uses schema version ${found}, but this Nesvo Next supports version ${supported}. A newer Nesvo Next is needed.`,
    );
    this.name = 'NewerDatabaseError';
    this.found = found;
    this.supported = supported;
  }
}

export type OpenedDatabase = {
  database: DatabaseSync;
  path: string;
  schemaVersion: number;
  backup: string | null;
};

const readVersion = (database: DatabaseSync, path: string): number => {
  const version = database.prepare('PRAGMA user_version').get()?.user_version;
  if (typeof version !== 'number')
    throw new Error(`Could not read the schema version of ${path}.`);
  return version;
};

const backupDatabase = (
  database: DatabaseSync,
  directory: string,
  version: number,
): string => {
  const backups = join(directory, 'backups');
  mkdirSync(backups, { recursive: true, mode: 0o700 });
  const stamp = new Date().toISOString().replaceAll(':', '-');
  const target = join(backups, `${DATABASE_FILE}.v${version}.${stamp}.bak`);
  const temporary = `${target}.${randomUUID()}.tmp`;
  try {
    database.prepare('VACUUM INTO ?').run(temporary);
    renameSync(temporary, target);
  } finally {
    rmSync(temporary, { force: true });
  }
  return target;
};

const validateMigrations = (migrations: readonly Migration[]) => {
  migrations.forEach((migration, index) => {
    if (migration.version !== index + 1)
      throw new Error('Migrations must be numbered 1, 2, 3 and so on.');
  });
};

export const openDatabase = (
  directory: string,
  migrations: readonly Migration[] = schemaMigrations,
): OpenedDatabase => {
  validateMigrations(migrations);
  const supported = migrations.length;
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const path = join(directory, DATABASE_FILE);
  const existing = Boolean(statSync(path, { throwIfNoEntry: false })?.size);
  const database = new DatabaseSync(path);
  try {
    const version = readVersion(database, path);
    if (version > supported)
      throw new NewerDatabaseError(path, version, supported);
    const backup =
      existing && version < supported
        ? backupDatabase(database, directory, version)
        : null;
    database.exec(
      'PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 250;',
    );
    for (const migration of migrations.slice(version)) {
      database.exec('BEGIN IMMEDIATE');
      try {
        migration.up(database);
        database.exec(`PRAGMA user_version = ${migration.version}`);
        database.exec('COMMIT');
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    }
    return { database, path, schemaVersion: supported, backup };
  } catch (error) {
    database.close();
    throw error;
  }
};
