import assert from 'node:assert/strict';
import test from 'node:test';
import { startHost, temporaryEnvironment } from './support/host-process.mjs';
import { createSession, runs, waitForSettled } from './support/sessions.mjs';

const FULL_ACCESS = { NESVO_NEXT_FIXTURE_FULL_ACCESS: '1' };

const hostWith = async (t, extra = {}) => {
  const context = temporaryEnvironment(t);
  Object.assign(context.environment, extra);
  const host = await startHost(context.environment, t).ready();
  return { ...context, host };
};

const modesOf = async host => ({
  claude: (await host.request('providers.modes', { provider: 'claude' })).modes,
  codex: (await host.request('providers.modes', { provider: 'codex' })).modes,
});

const rejectsWith = (promise, code, pattern) =>
  assert.rejects(
    promise,
    error => error.code === code && pattern.test(error.message),
  );

const sendAndSettle = async (host, sessionId, text, extra = {}) => {
  await host.request('sessions.send', { sessionId, text, ...extra });
  return waitForSettled(host, sessionId);
};

test('P1-12 each provider offers exactly the modes its installed CLI reports', async t => {
  const { host } = await hostWith(t);
  assert.deepEqual(await modesOf(host), {
    claude: ['read-only', 'supervised', 'accept-edits', 'auto'],
    codex: ['read-only', 'supervised'],
  });
  const claude = await host.request('providers.catalog', {
    provider: 'claude',
  });
  const codex = await host.request('providers.catalog', { provider: 'codex' });
  assert.deepEqual(claude.modes, [
    'read-only',
    'supervised',
    'accept-edits',
    'auto',
  ]);
  assert.deepEqual(codex.modes, ['read-only', 'supervised']);
});

test('P1-12 Supervised is hidden when Claude Code has no host permission prompts', async t => {
  const { host } = await hostWith(t, {
    NESVO_NEXT_FIXTURE_HOST_PROMPTS: '0',
  });
  assert.deepEqual((await modesOf(host)).claude, [
    'read-only',
    'accept-edits',
    'auto',
  ]);
});

test('P1-12 Full access is offered only when the installed CLI reports it', async t => {
  const { host } = await hostWith(t, FULL_ACCESS);
  assert.deepEqual(await modesOf(host), {
    claude: ['read-only', 'supervised', 'accept-edits', 'auto', 'full-access'],
    codex: ['read-only', 'supervised', 'full-access'],
  });
});

test('P1-12 a mode the installed CLI does not report is refused before any turn starts', async t => {
  const { host, workspace, environment } = await hostWith(t, {
    NESVO_NEXT_FIXTURE_HOST_PROMPTS: '0',
  });
  await rejectsWith(
    createSession(host, workspace, 'claude', 'Edit', { mode: 'supervised' }),
    'mode_unavailable',
    /does not offer Supervised/,
  );
  await rejectsWith(
    createSession(host, workspace, 'codex', 'Edit', { mode: 'accept-edits' }),
    'mode_unavailable',
    /does not offer Accept edits/,
  );
  await rejectsWith(
    createSession(host, workspace, 'codex', 'Edit', {
      mode: 'full-access',
      confirmFullAccess: true,
    }),
    'mode_unavailable',
    /does not offer Full access/,
  );
  const { session } = await createSession(host, workspace, 'codex', 'Read');
  await waitForSettled(host, session.id);
  await rejectsWith(
    host.request('sessions.send', {
      sessionId: session.id,
      text: 'Edit',
      mode: 'auto',
    }),
    'mode_unavailable',
    /does not offer Auto/,
  );
  assert.deepEqual(
    (await host.request('sessions.list')).sessions.map(entry => entry.mode),
    ['read-only'],
  );
  assert.equal(runs(environment).length, 1);
});

const CLAUDE_EXPECTED = {
  'read-only': {
    permissionMode: 'plan',
    permissionPrompts: 'none',
    permissionPromptTool: null,
    inputFormat: 'text',
    tools: 'Read,Glob,Grep',
    allowedTools: 'Read,Glob,Grep',
    disallowedTools: null,
  },
  supervised: {
    permissionMode: 'manual',
    permissionPrompts: 'host',
    permissionPromptTool: 'stdio',
    inputFormat: 'stream-json',
    tools: 'default',
    allowedTools: 'Read,Glob,Grep',
    disallowedTools: 'EnterPlanMode,ExitPlanMode,AskUserQuestion',
  },
  'accept-edits': {
    permissionMode: 'acceptEdits',
    permissionPrompts: 'host',
    permissionPromptTool: 'stdio',
    inputFormat: 'stream-json',
    tools: 'default',
    allowedTools: 'Read,Glob,Grep,TodoWrite',
    disallowedTools: 'EnterPlanMode,ExitPlanMode,AskUserQuestion',
  },
  auto: {
    permissionMode: 'auto',
    permissionPrompts: 'host',
    permissionPromptTool: 'stdio',
    inputFormat: 'stream-json',
    tools: 'default',
    allowedTools: 'Read,Glob,Grep,TodoWrite',
    disallowedTools: 'EnterPlanMode,ExitPlanMode,AskUserQuestion',
  },
  'full-access': {
    permissionMode: 'bypassPermissions',
    permissionPrompts: 'none',
    permissionPromptTool: null,
    inputFormat: 'text',
    tools: 'default',
    allowedTools: 'Read,Glob,Grep,TodoWrite',
    disallowedTools: 'EnterPlanMode,ExitPlanMode,AskUserQuestion',
  },
};

const CODEX_EXPECTED = workspace => ({
  'read-only': {
    sandboxMode: 'read-only',
    approvalPolicy: 'never',
    sandboxPolicy: { type: 'readOnly', networkAccess: false },
  },
  supervised: {
    sandboxMode: 'workspace-write',
    approvalPolicy: 'untrusted',
    sandboxPolicy: {
      type: 'workspaceWrite',
      writableRoots: [workspace],
      networkAccess: false,
      excludeTmpdirEnvVar: true,
      excludeSlashTmp: true,
    },
  },
  'full-access': {
    sandboxMode: 'danger-full-access',
    approvalPolicy: 'never',
    sandboxPolicy: { type: 'dangerFullAccess' },
  },
});

const pick = (run, keys) =>
  Object.fromEntries(keys.map(key => [key, run[key] ?? null]));

for (const [provider, expectedFor] of [
  ['claude', () => CLAUDE_EXPECTED],
  ['codex', CODEX_EXPECTED],
]) {
  test(`P1-13 every ${provider} mode reaches the CLI with its own permission settings and is recorded on the message`, async t => {
    const { host, workspace, environment } = await hostWith(t, FULL_ACCESS);
    const expected = expectedFor(workspace);
    const modes = Object.keys(expected);
    await host.request('settings.setFullAccess', { enabled: true });
    const { session } = await createSession(
      host,
      workspace,
      provider,
      'Start read-only',
    );
    await waitForSettled(host, session.id);
    for (const mode of modes.slice(1)) {
      const settled = await sendAndSettle(host, session.id, `Use ${mode}`, {
        mode,
        confirmFullAccess: mode === 'full-access',
      });
      assert.equal(settled.session.status, 'completed');
      assert.equal(settled.session.mode, mode);
    }
    const logged = runs(environment);
    assert.equal(logged.length, modes.length);
    modes.forEach((mode, index) => {
      const keys = Object.keys(expected[mode]);
      assert.deepEqual(pick(logged[index], keys), expected[mode], mode);
    });
    const { messages } = await host.request('sessions.get', {
      sessionId: session.id,
    });
    assert.deepEqual(
      messages
        .filter(message => message.kind === 'operator')
        .map(message => message.mode),
      modes,
    );
    assert.ok(
      messages
        .filter(message => message.kind !== 'operator')
        .every(message => message.mode === null),
    );
  });
}

test('P1-13 a mode change applies from the next turn and stays for later turns', async t => {
  const { host, workspace, environment } = await hostWith(t);
  const { session } = await createSession(
    host,
    workspace,
    'claude',
    'fixture:slow\nRead first',
  );
  await rejectsWith(
    host.request('sessions.send', {
      sessionId: session.id,
      text: 'Switch now',
      mode: 'accept-edits',
    }),
    'turn_active',
    /Wait for it to finish/,
  );
  assert.equal(
    (await host.request('sessions.get', { sessionId: session.id })).session
      .mode,
    'read-only',
  );
  await waitForSettled(host, session.id, 20_000);
  await sendAndSettle(host, session.id, 'Edit next', { mode: 'accept-edits' });
  await sendAndSettle(host, session.id, 'Keep editing');
  assert.deepEqual(
    runs(environment).map(run => run.permissionMode),
    ['plan', 'acceptEdits', 'acceptEdits'],
  );
  await host.stop();
  const restarted = await startHost(environment, t).ready();
  const after = await restarted.request('sessions.get', {
    sessionId: session.id,
  });
  assert.equal(after.session.mode, 'accept-edits');
  await sendAndSettle(restarted, session.id, 'After restart');
  assert.equal(runs(environment).at(-1).permissionMode, 'acceptEdits');
});

test('P1-13 a new session starts in the mode chosen in the form', async t => {
  const { host, workspace, environment } = await hostWith(t);
  const { session } = await createSession(host, workspace, 'codex', 'Edit', {
    mode: 'supervised',
  });
  assert.equal(session.mode, 'supervised');
  await waitForSettled(host, session.id);
  assert.equal(runs(environment)[0].sandboxMode, 'workspace-write');
});
