import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const hostPath = fileURLToPath(new URL('../dist/main.js', import.meta.url));
const claudeFixture = fileURLToPath(
  new URL('./claude-fixture.mjs', import.meta.url),
);
const codexFixture = fileURLToPath(
  new URL('./codex-fixture.mjs', import.meta.url),
);

function bounded(promise, description, timeout = 15_000) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(description)), timeout);
    }),
  ]).finally(() => clearTimeout(timer));
}

function launch(directory, pidFile, environment) {
  const child = spawn(process.execPath, [hostPath], {
    env: {
      ...process.env,
      NESVO_LOGIN_SHELL: 'off',
      NESVO_DATA_DIR: directory,
      NESVO_CLAUDE_EXECUTABLE: claudeFixture,
      NESVO_FIXTURE_PID_FILE: pidFile,
      NESVO_CODEX_EXECUTABLE: codexFixture,
      NESVO_CODEX_FIXTURE_PID_FILE: pidFile + '.codex',
      NESVO_CODEX_FIXTURE_STATE_DIR: pidFile + '.state',
      CLAUDE_CONFIG_DIR: join(directory, 'claude-config'),
      CODEX_HOME: join(directory, 'codex-config'),
      ...environment,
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
  const exited = new Promise(resolve =>
    child.once('exit', (code, signal) => resolve({ code, signal })),
  );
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
    return bounded(
      reply,
      `Host response timed out (${method} ${String(JSON.stringify(input)).slice(0, 300)}): ${stderr}`,
    );
  };
  return {
    request,
    stop: async () => {
      if (child.exitCode !== null) return;
      assert.equal((await request('shutdown')).type, 'shutdown');
      assert.deepEqual(
        await bounded(exited, `Host shutdown timed out: ${stderr}`),
        { code: 0, signal: null },
        stderr,
      );
    },
  };
}

test(
  'D99 device grants decide between preview and direct apply and never replay',
  { timeout: 120_000 },
  async () => {
    const root = await realpath(
      await mkdtemp(join(tmpdir(), 'nesvo-d99-grants-')),
    );
    const directory = join(root, 'host');
    const workspace = join(root, 'workspace');
    await mkdir(workspace);
    const environment = {
      NESVO_TEST_MODE: '1',
      NESVO_WORKFLOWS_HOME: join(root, 'workflows'),
    };
    const open = () => launch(directory, join(root, 'pids.json'), environment);
    let host = open();
    const cliPath = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
    const run = async (args, env = {}) => {
      const result = await promisify(execFile)(
        process.execPath,
        [cliPath, ...args, '--json'],
        {
          env: {
            ...process.env,
            NESVO_DATA_DIR: directory,
            NESVO_CONFIG_CONFIG: '',
            NESVO_CONFIG_SSH: '',
            NESVO_CONFIG_COMPUTER: '',
            NESVO_INBOX_CONFIG: '',
            NESVO_INBOX_SSH: '',
            NESVO_INBOX_COMPUTER: '',
            ...env,
          },
        },
      ).catch(error => error);
      return JSON.parse(result.stdout);
    };
    const operator = args => run(['config', 'device', ...args]);
    const device = token => command =>
      host
        .request('configuration', { token, command })
        .then(reply => reply.result);
    const read = async (call, target) =>
      (await call({ operation: 'get', target })).target;
    const apply = async (call, target, draft, actionId = randomUUID()) => {
      const { version } = await read(call, target);
      return call({
        operation: 'apply',
        mutation: {
          target,
          actionId,
          operation: 'update',
          baseVersion: version,
          draft,
        },
      });
    };
    try {
      const { session } = await host.request('create-session', {
        provider: 'Codex',
        model: 'fixture-codex',
        mode: 'read-only',
        title: 'Grant boundary',
        directory: workspace,
      });
      const retention = { area: 'computer', key: 'transcript-retention' };
      const retentionDraft = days => ({
        kind: 'computer',
        value: { key: 'transcript-retention', days },
      });

      const broad = await operator([
        'enroll',
        '--name',
        'Unconfirmed agent',
        '--grant',
        'all=read,propose,apply+direct',
      ]);
      assert.equal(broad.code, 'review-required', JSON.stringify(broad));
      const limited = await operator([
        'enroll',
        '--name',
        'Settings agent',
        '--grant',
        'computer=read,propose,apply',
      ]);
      assert.equal(limited.kind, 'enrollment', JSON.stringify(limited));
      const agent = device(limited.enrollment.token);

      const preview = await apply(agent, retention, retentionDraft(30));
      assert.equal(preview.kind, 'submission', JSON.stringify(preview));
      assert.equal(preview.receipt.status, 'pending');
      assert.deepEqual(preview.preview.grant, {
        area: 'computer',
        verb: 'apply',
        direct: true,
      });
      assert.match(preview.preview.message, /direct apply for the computer/);

      const granted = await operator([
        'grant',
        limited.enrollment.device.id,
        '--grant',
        'computer=read,propose,apply+direct',
        '--yes',
      ]);
      assert.equal(granted.kind, 'devices', JSON.stringify(granted));
      const actionId = randomUUID();
      const direct = await apply(agent, retention, retentionDraft(45), actionId);
      assert.equal(direct.receipt.status, 'applied', JSON.stringify(direct));
      assert.equal(direct.change.source.name, 'Settings agent');
      assert.equal(direct.change.decidedBy, 'device');
      assert.equal((await read(agent, retention)).value.value.days, 45);
      const repeat = await agent({
        operation: 'apply',
        mutation: {
          target: retention,
          actionId,
          operation: 'update',
          baseVersion: direct.change.baseVersion,
          draft: retentionDraft(45),
        },
      });
      assert.deepEqual(repeat.receipt, direct.receipt);
      const undone = await agent({
        operation: 'undo',
        input: {
          id: direct.receipt.id,
          revision: direct.receipt.revision,
          actionId: randomUUID(),
        },
      });
      assert.equal(undone.receipt.status, 'undone', JSON.stringify(undone));
      assert.equal((await read(agent, retention)).value.value.days, null);

      const everything = await operator([
        'enroll',
        '--name',
        'Owner agent',
        '--grant',
        'all=read,propose,apply+direct',
        '--yes',
      ]);
      assert.equal(everything.kind, 'enrollment', JSON.stringify(everything));
      const owner = device(everything.enrollment.token);
      const capabilities = (await owner({ operation: 'capabilities' }))
        .capabilities;
      assert.deepEqual(capabilities.directAreas, ['all']);
      assert.equal(capabilities.decisions, true);
      const { health } = await host.request('health');
      const fullAccess = {
        area: 'authority',
        subject: 'full-access-switch',
        id: health.instanceId,
      };
      const enabled = await apply(owner, fullAccess, {
        kind: 'authority',
        value: { kind: 'full-access-switch', enabled: true },
      });
      assert.equal(enabled.receipt.status, 'applied', JSON.stringify(enabled));
      assert.equal(enabled.change.classification, 'authority');
      assert.equal(
        (await host.request('claude-autonomy', { action: 'read' })).autonomy
          .fullAccessEnabled,
        true,
      );
      const title = { area: 'session-settings', id: session.id, key: 'title' };
      const renamed = await apply(owner, title, {
        kind: 'session-settings',
        value: { key: 'title', title: 'Renamed by agent' },
      });
      assert.equal(renamed.receipt.status, 'applied', JSON.stringify(renamed));
      assert.equal(
        (await host.request('get-session', { sessionId: session.id })).session
          .title,
        'Renamed by agent',
      );

      const trust = { area: 'operations', key: 'repository-trust' };
      const trusted = await apply(owner, trust, {
        kind: 'operation',
        value: {
          key: 'repository-trust',
          input: {
            action: 'add-pattern',
            actionId: randomUUID(),
            pattern: 'github.com/example-org/*',
          },
        },
      });
      assert.equal(trusted.receipt.status, 'applied', JSON.stringify(trusted));
      assert.equal(trusted.change.classification, 'authority');
      assert.ok(
        JSON.stringify((await read(owner, trust)).value).includes(
          'github.com/example-org/*',
        ),
      );
      const trustUndo = await owner({
        operation: 'undo',
        input: {
          id: trusted.receipt.id,
          revision: trusted.receipt.revision,
          actionId: randomUUID(),
        },
      });
      assert.equal(trustUndo.code, 'unsupported', JSON.stringify(trustUndo));
      assert.match(trustUndo.message, /revoke/);

      const selfGrant = await apply(
        owner,
        { area: 'authority', subject: 'devices', id: health.instanceId },
        { kind: 'authority', value: { kind: 'devices', name: 'Escalated' } },
      );
      assert.equal(selfGrant.code, 'review-required', JSON.stringify(selfGrant));
      assert.match(selfGrant.message, /Settings › Devices/);
      const elsewhere = join(root, 'elsewhere');
      await mkdir(elsewhere);
      await writeFile(
        join(elsewhere, 'configuration-operator.json'),
        await readFile(join(directory, 'configuration-operator.json')),
      );
      const withoutWriteProof = await operator([
        'grant',
        everything.enrollment.device.id,
        '--grant',
        'all=read,propose,apply+direct',
        '--yes',
        '--data-dir',
        elsewhere,
      ]);
      assert.equal(withoutWriteProof.code, 'unauthorized');
      assert.match(withoutWriteProof.message, /write to it/);

      const inboxDevice = (
        await host.request('enroll-external-inbox-device', {
          name: 'CI fixture',
        })
      ).enrollment;
      const posted = await run(
        [
          'inbox',
          'post',
          '--title',
          'Ship the fixture release?',
          '--actions',
          'approve,reject',
        ],
        { NESVO_INBOX_TOKEN: inboxDevice.token },
      );
      const decisionsBefore = await agent({ operation: 'decisions' });
      assert.equal(decisionsBefore.code, 'unauthorized');
      assert.match(decisionsBefore.message, /decisions area/);
      const pending = (await owner({ operation: 'decisions' })).decisions;
      const item = pending.find(entry => entry.itemId === posted.id);
      assert.ok(item, JSON.stringify(pending));
      const decide = {
        kind: 'inbox-item',
        actionId: randomUUID(),
        itemId: item.itemId,
        decision: 'answer',
        option: 'approve',
      };
      const answered = await owner({ operation: 'decide', answer: decide });
      assert.equal(answered.kind, 'decision', JSON.stringify(answered));
      assert.equal(answered.receipt.deviceName, 'Owner agent');
      const again = await owner({ operation: 'decide', answer: decide });
      assert.deepEqual(again.receipt, answered.receipt);
      assert.equal(
        (
          await owner({
            operation: 'decide',
            answer: { ...decide, option: 'reject' },
          })
        ).code,
        'conflict',
      );
      const status = await run(['inbox', 'status', posted.id], {
        NESVO_INBOX_TOKEN: inboxDevice.token,
      });
      assert.equal(status.action, 'approve', JSON.stringify(status));

      const revoked = await operator([
        'revoke',
        limited.enrollment.device.id,
      ]);
      assert.equal(revoked.kind, 'devices');
      const afterRevoke = await agent({
        operation: 'apply',
        mutation: {
          target: retention,
          actionId: randomUUID(),
          operation: 'update',
          baseVersion: direct.change.baseVersion,
          draft: retentionDraft(60),
        },
      });
      assert.equal(afterRevoke.code, 'unauthorized', JSON.stringify(afterRevoke));

      const historyBefore = (
        await owner({ operation: 'history', input: {} })
      ).page.changes.map(change => [change.id, change.status]);
      await host.stop();
      host = open();
      const historyAfter = (
        await owner({ operation: 'history', input: {} })
      ).page.changes.map(change => [change.id, change.status]);
      assert.deepEqual(historyAfter, historyBefore);
      const replayed = await owner({ operation: 'decide', answer: decide });
      assert.deepEqual(replayed.receipt, answered.receipt);
      assert.equal(
        (
          await host.request('claude-autonomy', { action: 'read' })
        ).autonomy.fullAccessEnabled,
        true,
      );

      const coverage = await run(['config', 'coverage']);
      const covered = new Set(coverage.areas.map(entry => entry.area));
      const supported = (await owner({ operation: 'capabilities' }))
        .capabilities.areas;
      for (const area of supported)
        assert.ok(covered.has(area), `${area} lacks CLI and MCP coverage`);
      assert.match(coverage.areas.find(entry => entry.area === 'settings').settings, /minimum free space/);
      const operatorToken = everything.enrollment.token;
      const disk = await run(['config', 'get', 'settings', 'minimum-free-space'], { NESVO_CONFIG_TOKEN: operatorToken });
      assert.equal(disk.target.value.value, 5);
      const mcp = spawn(process.execPath, [cliPath, 'mcp'], {
        env: { ...process.env, NESVO_CONFIG_TOKEN: operatorToken, NESVO_DATA_DIR: directory },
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
      const tools = new Set(
        (await rpc(2, 'tools/list', {})).tools.map(tool => tool.name),
      );
      const savedDisk = await rpc(3, 'tools/call', {
        name: 'config_apply',
        arguments: {
          target: disk.target.target,
          actionId: randomUUID(),
          operation: 'update',
          baseVersion: disk.target.version,
          draft: { kind: 'minimum-free-space', value: 4 },
        },
      });
      mcp.stdin.end();
      assert.equal(savedDisk.structuredContent?.receipt?.status, 'applied', JSON.stringify(savedDisk));
      assert.equal((await read(owner, disk.target.target)).value.value, 4);
      const help = await promisify(execFile)(process.execPath, [
        cliPath,
        '--help',
      ]);
      for (const entry of coverage.areas)
        for (const name of [...entry.mcp.read, ...entry.mcp.write])
          assert.ok(tools.has(name), `${entry.area}: missing MCP ${name}`);
      for (const entry of [
        ...coverage.areas.flatMap(area => [...area.cli.read, ...area.cli.write]),
        ...coverage.commands.cli,
      ])
        assert.ok(help.stdout.includes(`nesvo ${entry}`), `missing ${entry}`);
      for (const name of coverage.commands.mcp)
        assert.ok(tools.has(name), `missing MCP ${name}`);
    } finally {
      await host.stop();
      await rm(root, { recursive: true, force: true });
    }
  },
);

test(
  'D99 grants decide whether a device widens the D95 launch policy directly',
  { timeout: 60_000 },
  async () => {
    const root = await realpath(
      await mkdtemp(join(tmpdir(), 'nesvo-d99-launch-')),
    );
    const directory = join(root, 'host');
    const host = launch(directory, join(root, 'pids.json'), {
      NESVO_TEST_MODE: '1',
      NESVO_WORKFLOWS_HOME: join(root, 'workflows'),
    });
    const cliPath = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
    const operator = async args => {
      const result = await promisify(execFile)(
        process.execPath,
        [cliPath, 'config', 'device', ...args, '--json'],
        {
          env: {
            ...process.env,
            NESVO_DATA_DIR: directory,
            NESVO_CONFIG_CONFIG: '',
            NESVO_CONFIG_SSH: '',
            NESVO_CONFIG_COMPUTER: '',
          },
        },
      ).catch(error => error);
      return JSON.parse(result.stdout);
    };
    const target = { area: 'launch-policy', key: 'workflows' };
    const widen = async (token, workflow) => {
      const call = command =>
        host
          .request('configuration', { token, command })
          .then(reply => reply.result);
      const { version } = (await call({ operation: 'get', target })).target;
      return call({
        operation: 'apply',
        mutation: {
          target,
          actionId: randomUUID(),
          operation: 'update',
          baseVersion: version,
          draft: {
            kind: 'launch-policy',
            value: {
              entries: [
                { workflow, folder: join(root, 'work'), modes: ['read-only'] },
              ],
            },
          },
        },
      });
    };
    try {
      assert.equal((await host.request('health')).type, 'health');
      const enrolled = await operator([
        'enroll',
        '--name',
        'Launch agent',
        '--grant',
        'launch-policy=read,propose,apply',
      ]);
      assert.equal(enrolled.kind, 'enrollment', JSON.stringify(enrolled));
      const { token, device } = enrolled.enrollment;
      const preview = await widen(token, 'ship-stage');
      assert.equal(preview.receipt.status, 'pending', JSON.stringify(preview));
      assert.equal(preview.change.classification, 'authority');
      assert.deepEqual(preview.preview.grant, {
        area: 'launch-policy',
        verb: 'apply',
        direct: true,
      });
      assert.match(preview.preview.message, /direct apply for the launch-policy/);
      assert.deepEqual(
        (await host.request('read-launch-policy')).state.policy.entries,
        [],
      );
      const granted = await operator([
        'grant',
        device.id,
        '--grant',
        'launch-policy=read,propose,apply+direct',
        '--yes',
      ]);
      assert.equal(granted.kind, 'devices', JSON.stringify(granted));
      const direct = await widen(token, 'review-stage');
      assert.equal(direct.receipt.status, 'applied', JSON.stringify(direct));
      assert.equal(direct.change.classification, 'authority');
      assert.equal(direct.change.decidedBy, 'device');
      assert.deepEqual(
        (await host.request('read-launch-policy')).state.policy.entries.map(
          entry => entry.workflow,
        ),
        ['review-stage'],
      );
    } finally {
      await host.stop();
      await rm(root, { recursive: true, force: true });
    }
  },
);

test(
  'D99 undo refuses a restore that needs an owner effect',
  { timeout: 60_000 },
  async () => {
    const root = await realpath(
      await mkdtemp(join(tmpdir(), 'nesvo-d99-undo-')),
    );
    const directory = join(root, 'host');
    const workspace = join(root, 'workspace');
    await mkdir(workspace);
    const host = launch(directory, join(root, 'pids.json'), {
      NESVO_TEST_MODE: '1',
      NESVO_TEST_FULL_ACCESS: '1',
      NESVO_WORKFLOWS_HOME: join(root, 'workflows'),
    });
    const cliPath = fileURLToPath(new URL('../dist/cli.js', import.meta.url));
    try {
      const { health } = await host.request('health');
      const enrolled = JSON.parse(
        (
          await promisify(execFile)(
            process.execPath,
            [
              cliPath,
              'config',
              'device',
              'enroll',
              '--name',
              'Owner agent',
              '--grant',
              'all=read,propose,apply+direct',
              '--yes',
              '--json',
            ],
            {
              env: {
                ...process.env,
                NESVO_DATA_DIR: directory,
                NESVO_CONFIG_CONFIG: '',
                NESVO_CONFIG_SSH: '',
                NESVO_CONFIG_COMPUTER: '',
              },
            },
          )
        ).stdout,
      );
      const owner = command =>
        host
          .request('configuration', {
            token: enrolled.enrollment.token,
            command,
          })
          .then(reply => reply.result);
      const apply = async (target, draft) => {
        const { version } = (await owner({ operation: 'get', target })).target;
        return owner({
          operation: 'apply',
          mutation: {
            target,
            actionId: randomUUID(),
            operation: 'update',
            baseVersion: version,
            draft,
          },
        });
      };
      const switched = await apply(
        { area: 'authority', subject: 'full-access-switch', id: health.instanceId },
        {
          kind: 'authority',
          value: { kind: 'full-access-switch', enabled: true },
        },
      );
      assert.equal(switched.receipt.status, 'applied', JSON.stringify(switched));
      const { session } = await host.request('create-session', {
        provider: 'Codex',
        model: 'fixture-codex',
        mode: 'read-only',
        title: 'Undo boundary',
        directory: workspace,
      });
      const mode = { area: 'authority', subject: 'session-mode', id: session.id };
      const full = await apply(mode, { kind: 'authority', value: 'full-access' });
      assert.equal(full.receipt?.status, 'applied', JSON.stringify(full));
      const narrowed = await apply(mode, {
        kind: 'authority',
        value: 'read-only',
      });
      assert.equal(narrowed.receipt.status, 'applied', JSON.stringify(narrowed));
      const undone = await owner({
        operation: 'undo',
        input: {
          id: narrowed.receipt.id,
          revision: narrowed.receipt.revision,
          actionId: randomUUID(),
        },
      });
      assert.equal(undone.code, 'review-required', JSON.stringify(undone));
      assert.match(undone.message, /Confirm Full access/);
      assert.equal(
        (await host.request('get-session', { sessionId: session.id })).session
          .mode,
        'read-only',
      );
    } finally {
      await host.stop();
      await rm(root, { recursive: true, force: true });
    }
  },
);
