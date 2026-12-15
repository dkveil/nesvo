import type { Migration } from './migrations.ts';

export const schemaMigrations: readonly Migration[] = [
  {
    version: 1,
    up: database => {
      database.exec(`
        CREATE TABLE metadata (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        ) STRICT;
      `);
    },
  },
];
