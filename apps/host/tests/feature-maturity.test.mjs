import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import {
  defaultExperimentalFeatures,
  featureAreas,
  isFeatureAreaVisible,
  showExperimentalAreas,
  unknownExperimentalAreas,
} from '../../../packages/contracts/src/feature-maturity.ts';

const hostPath = fileURLToPath(new URL('../dist/main.js', import.meta.url));
const cliPath = fileURLToPath(new URL('../dist/cli.js', import.meta.url));

function bounded(promise, description, timeout = 15_000) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(description)), timeout);
    }),
  ]).finally(() => clearTimeout(timer));
}

function launch(directory) {
  const child = spawn(process.execPath, [hostPath], {
    env: {
      ...process.env,
      NESVO_LOGIN_SHELL: 'off',
      NESVO_DATA_DIR: directory,
      NESVO_TEST_MODE: '1',
    },
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true,
  });
  let stderr = '';
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', data => {
    stderr += data;
  });
  const pending = new Map();
  const exited = new Promise(resolve => child.once('exit', resolve));
  createInterface({ input: child.stdout }).on('line', line => {
    const message = JSON.parse(line);
    const waiter = message.id && pending.get(message.id);
    if (!waiter) return;
    pending.delete(message.id);
    waiter(message);
  });
  const request = (method, input) => {
    const id = randomUUID();
    const reply = new Promise(resolve => pending.set(id, resolve));
    child.stdin.write(
      JSON.stringify({ id, method, ...(input ? { input } : {}) }) + '\n',
    );
    return bounded(reply, `Host response timed out (${method}): ${stderr}`);
  };
  return {
    request,
    stop: async () => {
      if (child.exitCode !== null) return;
      await request('shutdown');
      await bounded(exited, `Host shutdown timed out: ${stderr}`);
    },
  };
}

test('experimental visibility defaults to hidden and widens only by choice', () => {
  const experimental = featureAreas.filter(
    area => area.status === 'experimental',
  );
  assert.ok(experimental.length > 0);
  for (const area of featureAreas)
    assert.equal(
      isFeatureAreaVisible(area.id, defaultExperimentalFeatures, false),
      area.status === 'core' || area.status === 'verified',
      area.id,
    );
  assert.equal(
    isFeatureAreaVisible('component-catalog', { mode: 'all' }, false),
    false,
  );
  assert.equal(
    isFeatureAreaVisible('component-catalog', defaultExperimentalFeatures, true),
    true,
  );
  const selected = showExperimentalAreas(defaultExperimentalFeatures, [
    'workflows',
  ]);
  assert.deepEqual(selected, { mode: 'selected', areas: ['workflows'] });
  assert.equal(isFeatureAreaVisible('workflows', selected, false), true);
  assert.equal(isFeatureAreaVisible('automations', selected, false), false);
  assert.deepEqual(
    unknownExperimentalAreas({
      mode: 'selected',
      areas: ['workflows', 'session-chat', 'unknown-area'],
    }),
    ['session-chat', 'unknown-area'],
  );
});

test(
  'CLI and MCP list feature areas and mark experimental operations',
  { timeout: 120_000 },
  async () => {
    const root = await realpath(
      await mkdtemp(join(tmpdir(), 'nesvo-maturity-host-')),
    );
    const directory = join(root, 'host');
    const host = launch(directory);
    let mcp;
    const baseEnv = {
      ...process.env,
      NESVO_DATA_DIR: directory,
      NESVO_CONFIG_CONFIG: '',
      NESVO_CONFIG_SSH: '',
      NESVO_CONFIG_COMPUTER: '',
    };
    const cli = (args, env = {}) =>
      promisify(execFile)(process.execPath, [cliPath, ...args], {
        env: { ...baseEnv, ...env },
        windowsHide: true,
      }).catch(error => error);
    try {
      assert.equal((await host.request('health')).type, 'health');
      const listing = JSON.parse(
        (await cli(['config', 'features', '--json'])).stdout,
      );
      assert.equal(listing.kind, 'feature-areas');
      assert.equal(listing.areas.length, featureAreas.length);
      assert.deepEqual(listing.setting, {
        area: 'settings',
        key: 'experimental-features',
      });
      const enrolled = JSON.parse(
        (
          await cli([
            'config',
            'device',
            'enroll',
            '--name',
            'Maturity agent',
            '--grant',
            'runtime=read',
            '--grant',
            'settings=read',
            '--yes',
            '--json',
          ])
        ).stdout,
      );
      assert.equal(enrolled.kind, 'enrollment', JSON.stringify(enrolled));
      const token = { NESVO_CONFIG_TOKEN: enrolled.enrollment.token };

      const text = await new Promise((resolve, reject) => {
        const child = spawn(
          process.execPath,
          [cliPath, 'config', 'runtime', 'workflow-list'],
          { env: { ...baseEnv, ...token }, windowsHide: true },
        );
        let stdout = '';
        let stderr = '';
        child.stdout.on('data', data => (stdout += data));
        child.stderr.on('data', data => (stderr += data));
        child.once('error', reject);
        child.once('exit', () => resolve({ stdout, stderr }));
        child.stdin.end(JSON.stringify({ input: {} }));
      });
      assert.match(
        text.stderr,
        /^Experimental feature area: Workflows$/m,
      );
      assert.equal(JSON.parse(text.stdout).experimental.area, 'workflows');
      const core = JSON.parse(
        (
          await cli(
            ['config', 'get', 'settings', 'minimum-free-space', '--json'],
            token,
          )
        ).stdout,
      );
      assert.equal(core.ok, true, JSON.stringify(core));
      assert.equal(core.experimental, undefined);

      mcp = spawn(process.execPath, [cliPath, 'mcp'], {
        env: { ...baseEnv, ...token },
        stdio: ['pipe', 'pipe', 'pipe'],
        windowsHide: true,
      });
      const lines = createInterface({ input: mcp.stdout })[
        Symbol.asyncIterator
      ]();
      const rpc = async (id, method, params) => {
        mcp.stdin.write(
          JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n',
        );
        return JSON.parse((await bounded(lines.next(), method)).value).result;
      };
      await rpc(1, 'initialize', { protocolVersion: '2025-11-25' });
      mcp.stdin.write(
        JSON.stringify({
          jsonrpc: '2.0',
          method: 'notifications/initialized',
        }) + '\n',
      );
      const tools = (await rpc(2, 'tools/list', {})).tools.map(
        tool => tool.name,
      );
      assert.ok(tools.includes('features_list'));
      const areas = await rpc(3, 'tools/call', {
        name: 'features_list',
        arguments: {},
      });
      assert.equal(
        areas.structuredContent.areas.find(area => area.id === 'automations')
          .status,
        'experimental',
      );
      const automations = await rpc(4, 'tools/call', {
        name: 'runtime_automation_list',
        arguments: { input: {} },
      });
      assert.deepEqual(automations.structuredContent.experimental, {
        area: 'automations',
        label: 'Automations',
        status: 'experimental',
      });
      const disk = await rpc(5, 'tools/call', {
        name: 'config_get',
        arguments: {
          target: { area: 'settings', key: 'minimum-free-space' },
        },
      });
      assert.equal(disk.structuredContent.ok, true, JSON.stringify(disk));
      assert.equal(disk.structuredContent.experimental, undefined);
      mcp.stdin.end();
    } finally {
      if (mcp && mcp.exitCode === null) {
        const exited = new Promise(resolve => mcp.once('exit', resolve));
        mcp.stdin.end();
        await bounded(exited, 'MCP shutdown timed out', 5_000).catch(() =>
          mcp.kill(),
        );
      }
      await host.stop();
      await rm(root, { recursive: true, force: true });
    }
  },
);
