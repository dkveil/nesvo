import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { startHost, temporaryEnvironment } from './support/host-process.mjs';

test('P0-3 a second host on the same data directory refuses to start', async t => {
  const { environment } = temporaryEnvironment(t);
  const first = await startHost(environment, t).ready();
  const second = startHost(environment, t);
  const exit = await second.exited;
  assert.equal(exit.code, 2);
  assert.match(
    second.stderr,
    /Another Nesvo Next host already owns the data directory/,
  );
  assert.equal((await first.request('host.health')).status, 'ok');
});

test('P0-3 the data directory is released when the host stops', async t => {
  const { environment } = temporaryEnvironment(t);
  const first = await startHost(environment, t).ready();
  assert.equal((await first.stop()).code, 0);
  const second = await startHost(environment, t).ready();
  assert.equal((await second.request('host.health')).status, 'ok');
});

test('P0-3 the host uses NESVO_NEXT_DATA_DIR and otherwise a default separate from the old app', async t => {
  const { environment, data, home } = temporaryEnvironment(t);
  const configured = await startHost(environment, t).ready();
  assert.equal((await configured.request('host.health')).dataDirectory, data);
  assert.equal(existsSync(join(data, 'nesvo-next.sqlite')), true);
  await configured.stop();
  const { NESVO_NEXT_DATA_DIR: _unused, ...withoutDirectory } = environment;
  const fallback = await startHost(withoutDirectory, t).ready();
  const directory = (await fallback.request('host.health')).dataDirectory;
  assert.equal(directory, join(home, '.nesvo-next'));
  assert.notEqual(directory, join(home, '.config', 'Nesvo', 'host'));
});

test('P0-3 a relative NESVO_NEXT_DATA_DIR is refused', async t => {
  const { environment } = temporaryEnvironment(t);
  const host = startHost(
    { ...environment, NESVO_NEXT_DATA_DIR: 'relative/dir' },
    t,
  );
  assert.equal((await host.exited).code, 2);
  assert.match(host.stderr, /must be an absolute path/);
});
