import assert from 'node:assert/strict';
import { readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { openDatabase } from '../src/database/migrations.ts';
import { schemaMigrations } from '../src/database/schema.ts';
import { startHost, temporaryEnvironment } from './support/host-process.mjs';

const backups = directory => {
  try {
    return readdirSync(join(directory, 'backups'));
  } catch {
    return [];
  }
};

test('P0-4 a new data directory gets the current schema version, starting at 1, without a backup', t => {
  const { data } = temporaryEnvironment(t);
  const opened = openDatabase(data);
  t.after(() => opened.database.close());
  assert.equal(schemaMigrations[0].version, 1);
  assert.equal(schemaMigrations.length, 2);
  assert.equal(
    opened.database.prepare('PRAGMA user_version').get().user_version,
    schemaMigrations.length,
  );
  assert.equal(opened.backup, null);
  assert.deepEqual(backups(data), []);
});

test('P0-4 migrating an existing database writes a backup first', t => {
  const { data } = temporaryEnvironment(t);
  openDatabase(data).database.close();
  const seed = new DatabaseSync(join(data, 'nesvo-next.sqlite'));
  seed.exec("INSERT INTO metadata (key, value) VALUES ('marker', 'v1')");
  seed.close();
  const next = [
    ...schemaMigrations,
    {
      version: schemaMigrations.length + 1,
      up: database => database.exec('CREATE TABLE probe (id INTEGER) STRICT'),
    },
  ];
  const opened = openDatabase(data, next);
  t.after(() => opened.database.close());
  assert.equal(opened.schemaVersion, next.length);
  assert.ok(opened.backup);
  const files = backups(data);
  assert.equal(files.length, 1);
  assert.match(
    files[0],
    new RegExp(`^nesvo-next\\.sqlite\\.v${schemaMigrations.length}\\.`),
  );
  const copy = new DatabaseSync(opened.backup, { readOnly: true });
  t.after(() => copy.close());
  assert.equal(
    copy.prepare('PRAGMA user_version').get().user_version,
    schemaMigrations.length,
  );
  assert.equal(
    copy.prepare("SELECT value FROM metadata WHERE key = 'marker'").get().value,
    'v1',
  );
  assert.equal(
    copy
      .prepare("SELECT count(*) AS n FROM sqlite_master WHERE name = 'probe'")
      .get().n,
    0,
  );
});

test('P0-4 a failed migration rolls back and leaves the version unchanged', t => {
  const { data } = temporaryEnvironment(t);
  openDatabase(data).database.close();
  const broken = [
    ...schemaMigrations,
    {
      version: schemaMigrations.length + 1,
      up: database => {
        database.exec('CREATE TABLE partial (id INTEGER) STRICT');
        throw new Error('broken migration');
      },
    },
  ];
  assert.throws(() => openDatabase(data, broken), /broken migration/);
  const check = new DatabaseSync(join(data, 'nesvo-next.sqlite'), {
    readOnly: true,
  });
  t.after(() => check.close());
  assert.equal(
    check.prepare('PRAGMA user_version').get().user_version,
    schemaMigrations.length,
  );
  assert.equal(
    check
      .prepare("SELECT count(*) AS n FROM sqlite_master WHERE name = 'partial'")
      .get().n,
    0,
  );
});

test('P0-4 a database from a newer version is refused and the host does not start', async t => {
  const { data, environment } = temporaryEnvironment(t);
  openDatabase(data).database.close();
  const database = new DatabaseSync(join(data, 'nesvo-next.sqlite'));
  database.exec(`PRAGMA user_version = ${schemaMigrations.length + 5}`);
  database.close();
  assert.throws(() => openDatabase(data), /A newer Nesvo Next is needed/);
  const host = startHost(environment, t);
  assert.equal((await host.exited).code, 2);
  assert.match(
    host.stderr,
    /uses schema version \d+, but this Nesvo Next supports version/,
  );
  const after = new DatabaseSync(join(data, 'nesvo-next.sqlite'), {
    readOnly: true,
  });
  t.after(() => after.close());
  assert.equal(
    after.prepare('PRAGMA user_version').get().user_version,
    schemaMigrations.length + 5,
  );
});

test('P0-4 a file that is not a database is refused without being overwritten', async t => {
  const { data, environment } = temporaryEnvironment(t);
  writeFileSync(
    join(data, 'nesvo-next.sqlite'),
    'not a database at all, just text '.repeat(200),
  );
  const host = startHost(environment, t);
  assert.equal((await host.exited).code, 2);
});

test('P0-4 a phase 1 version 1 database migrates to version 2 with a backup and keeps its sessions', async t => {
  const { data, environment, workspace } = temporaryEnvironment(t);
  openDatabase(data, schemaMigrations.slice(0, 1)).database.close();
  const seed = new DatabaseSync(join(data, 'nesvo-next.sqlite'));
  seed.exec(`
    INSERT INTO sessions (id, provider, model, effort, folder, title, status, provider_thread_id, provider_initialized, created_at, last_activity_at)
    VALUES ('s1', 'claude', 'default', NULL, '${workspace.replaceAll("'", "''")}', 'Old session', 'completed', '11111111-1111-4111-8111-111111111111', 1, '2026-12-01T00:00:00.000Z', '2026-12-01T00:00:00.000Z');
    INSERT INTO turns (id, session_id, status, started_at, ended_at) VALUES ('t1', 's1', 'completed', '2026-12-01T00:00:00.000Z', '2026-12-01T00:00:01.000Z');
    INSERT INTO messages (id, session_id, seq, turn_id, kind, text, created_at) VALUES ('m1', 's1', 0, NULL, 'operator', 'Hello', '2026-12-01T00:00:00.000Z');
  `);
  assert.equal(seed.prepare('PRAGMA user_version').get().user_version, 1);
  seed.close();
  const host = await startHost(environment, t).ready();
  const health = await host.request('host.health');
  assert.equal(health.schemaVersion, 2);
  const files = backups(data);
  assert.equal(files.length, 1);
  assert.match(files[0], /^nesvo-next\.sqlite\.v1\./);
  const { session, messages } = await host.request('sessions.get', {
    sessionId: 's1',
  });
  assert.equal(session.title, 'Old session');
  assert.equal(session.mode, 'read-only');
  assert.equal(session.awaitingApproval, false);
  assert.deepEqual(
    messages.map(message => [message.text, message.mode, message.approval]),
    [['Hello', null, null]],
  );
  assert.deepEqual(await host.request('settings.get'), {
    fullAccessEnabled: false,
  });
});
