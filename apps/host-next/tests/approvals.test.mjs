import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { startHost, temporaryEnvironment } from './support/host-process.mjs';
import {
  createSession,
  holdInfo,
  runs,
  waitForSettled,
  waitUntil,
} from './support/sessions.mjs';

const WRITABLE = { claude: 'supervised', codex: 'supervised' };
const ALLOWED = {
  claude: 'Fixture action allowed.',
  codex: 'Codex fixture command accepted.',
};
const DECLINED = {
  claude: 'Fixture action denied: The operator denied this action.',
  codex: 'Codex fixture command declined.',
};

const decisions = environment => {
  const file = join(environment.NESVO_NEXT_FIXTURE_STATE, 'decisions.jsonl');
  return existsSync(file)
    ? readFileSync(file, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map(line => JSON.parse(line))
    : [];
};

const approvalMessages = async (host, sessionId) =>
  (await host.request('sessions.get', { sessionId })).messages.filter(
    message => message.kind === 'approval',
  );

const waitForPending = (host, sessionId, count = 1) =>
  waitUntil(
    async () => {
      const pending = (await approvalMessages(host, sessionId)).filter(
        message => message.approval.status === 'pending',
      );
      return pending.length >= count ? pending : null;
    },
    10_000,
    'a pending approval',
  );

const start = async (t, provider, text, extra = {}) => {
  const context = temporaryEnvironment(t);
  const host = await startHost(context.environment, t).ready();
  const { session } = await createSession(
    host,
    context.workspace,
    provider,
    text,
    { mode: WRITABLE[provider], ...extra },
  );
  return { ...context, host, session };
};

const decide = (host, session, message, decision) =>
  host.request('approvals.decide', {
    sessionId: session.id,
    turnId: message.approval.turnId,
    approvalId: message.approval.id,
    decision,
  });

const lastAgentText = async (host, sessionId) =>
  (await host.request('sessions.get', { sessionId })).messages
    .filter(message => message.kind === 'agent')
    .at(-1)?.text;

const rejectsWith = (promise, code) =>
  assert.rejects(promise, error => error.code === code);

for (const provider of ['claude', 'codex']) {
  test(`P1-14 a reviewable operation waits for the operator and the session needs attention (${provider})`, async t => {
    const { host, session, environment } = await start(
      t,
      provider,
      'fixture:approve\nCreate a marker',
    );
    const [pending] = await waitForPending(host, session.id);
    assert.equal(pending.approval.kind, 'command');
    assert.equal(pending.approval.title, 'Run command');
    assert.equal(pending.approval.subject, 'touch nesvo-fixture-marker');
    assert.match(
      pending.approval.reason ?? '',
      /Fixture (asks before acting|approval boundary check)/,
    );
    await new Promise(resolve => setTimeout(resolve, 700));
    const { sessions } = await host.request('sessions.list');
    assert.equal(sessions[0].status, 'running');
    assert.equal(sessions[0].awaitingApproval, true);
    assert.equal(
      (await approvalMessages(host, session.id))[0].approval.status,
      'pending',
    );
    assert.deepEqual(decisions(environment), []);
    await decide(host, session, pending, 'decline');
    await waitForSettled(host, session.id);
  });

  test(`P1-15 Allow once lets that one call through (${provider})`, async t => {
    const { host, session, workspace } = await start(
      t,
      provider,
      'fixture:approve\nCreate a marker',
    );
    const [pending] = await waitForPending(host, session.id);
    const { approval } = await decide(host, session, pending, 'allow');
    assert.equal(approval.status, 'allowed');
    assert.ok(approval.decidedAt);
    const settled = await waitForSettled(host, session.id);
    assert.equal(settled.session.status, 'completed');
    assert.equal(settled.session.awaitingApproval, false);
    assert.ok(existsSync(join(workspace, '.nesvo-next-approved-1')));
    assert.equal(await lastAgentText(host, session.id), ALLOWED[provider]);
  });

  test(`P1-15 Decline refuses the call, the agent receives the refusal and the turn continues (${provider})`, async t => {
    const { host, session, workspace, environment } = await start(
      t,
      provider,
      'fixture:approve\nCreate a marker',
    );
    const [pending] = await waitForPending(host, session.id);
    const { approval } = await decide(host, session, pending, 'decline');
    assert.equal(approval.status, 'declined');
    const settled = await waitForSettled(host, session.id);
    assert.equal(settled.session.status, 'completed');
    assert.ok(!existsSync(join(workspace, '.nesvo-next-approved-1')));
    assert.equal(await lastAgentText(host, session.id), DECLINED[provider]);
    const [logged] = decisions(environment);
    if (provider === 'claude') {
      assert.equal(logged.decision.behavior, 'deny');
      assert.equal(logged.decision.message, 'The operator denied this action.');
    } else assert.equal(logged.decision, 'decline');
  });

  test(`P1-15 Allow once covers only that call: the next call asks again (${provider})`, async t => {
    const { host, session, workspace } = await start(
      t,
      provider,
      'fixture:approve-twice\nCreate two markers',
    );
    const [first] = await waitForPending(host, session.id);
    await decide(host, session, first, 'allow');
    const second = await waitUntil(async () => {
      const pending = (await approvalMessages(host, session.id)).filter(
        message =>
          message.approval.status === 'pending' && message.id !== first.id,
      );
      return pending[0] ?? null;
    });
    assert.equal(
      (await host.request('sessions.get', { sessionId: session.id })).session
        .awaitingApproval,
      true,
    );
    await decide(host, session, second, 'decline');
    await waitForSettled(host, session.id);
    assert.ok(existsSync(join(workspace, '.nesvo-next-approved-1')));
    assert.ok(!existsSync(join(workspace, '.nesvo-next-approved-2')));
    assert.deepEqual(
      (await approvalMessages(host, session.id)).map(
        message => message.approval.status,
      ),
      ['allowed', 'declined'],
    );
  });

  test(`P1-15 a file change shows the file and is written only after Allow once (${provider})`, async t => {
    const { host, session, workspace } = await start(
      t,
      provider,
      'fixture:approve-file\nWrite a file',
    );
    const [pending] = await waitForPending(host, session.id);
    assert.equal(pending.approval.kind, 'file-change');
    assert.equal(
      pending.approval.subject,
      join(workspace, 'nesvo-fixture-write.txt'),
    );
    assert.ok(!existsSync(join(workspace, 'nesvo-fixture-write.txt')));
    await decide(host, session, pending, 'allow');
    await waitForSettled(host, session.id);
    assert.ok(existsSync(join(workspace, 'nesvo-fixture-write.txt')));
  });

  test(`P1-14 a request the provider withdraws stops waiting (${provider})`, async t => {
    const { host, session } = await start(
      t,
      provider,
      'fixture:approve-cancel\nAsk then withdraw',
    );
    const settled = await waitForSettled(host, session.id);
    assert.equal(settled.session.status, 'completed');
    assert.equal(settled.session.awaitingApproval, false);
    assert.deepEqual(
      (await approvalMessages(host, session.id)).map(
        message => message.approval.status,
      ),
      ['withdrawn'],
    );
  });

  test(`P1-16 after a host restart a pending approval is never answered: the turn is interrupted with a notice and nothing is replayed (${provider})`, async t => {
    const { host, session, environment } = await start(
      t,
      provider,
      'fixture:approve\nCreate a marker',
    );
    const [pending] = await waitForPending(host, session.id);
    const hold = await waitUntil(() => holdInfo(environment, provider));
    await host.stop('SIGKILL');
    try {
      process.kill(hold.pid, 'SIGKILL');
    } catch {}
    const restarted = await startHost(environment, t).ready();
    const after = await restarted.request('sessions.get', {
      sessionId: session.id,
    });
    assert.equal(after.session.status, 'interrupted');
    assert.equal(after.session.awaitingApproval, false);
    const approval = after.messages.find(message => message.id === pending.id);
    assert.equal(approval.approval.status, 'interrupted');
    assert.match(
      after.messages.at(-1).text,
      /The host stopped before this turn finished. Nothing was replayed./,
    );
    await rejectsWith(
      decide(restarted, session, pending, 'allow'),
      'approval_not_pending',
    );
    assert.deepEqual(decisions(environment), []);
    assert.equal(runs(environment).length, 1);
  });

  test(`P1-16 a pending approval is still pending for a client that reconnects (${provider})`, async t => {
    const { host, session } = await start(
      t,
      provider,
      'fixture:approve\nCreate a marker',
    );
    const [pending] = await waitForPending(host, session.id);
    const reloaded = await host.request('sessions.get', {
      sessionId: session.id,
    });
    assert.deepEqual(
      reloaded.messages.find(message => message.id === pending.id),
      pending,
    );
    assert.equal(reloaded.session.awaitingApproval, true);
    await decide(host, session, pending, 'allow');
    await waitForSettled(host, session.id);
  });

  test(`P1-17 a repeated decision is rejected (${provider})`, async t => {
    const { host, session, environment } = await start(
      t,
      provider,
      'fixture:approve\nCreate a marker',
    );
    const [pending] = await waitForPending(host, session.id);
    await decide(host, session, pending, 'allow');
    await rejectsWith(
      decide(host, session, pending, 'allow'),
      'approval_not_pending',
    );
    await rejectsWith(
      decide(host, session, pending, 'decline'),
      'approval_not_pending',
    );
    await waitForSettled(host, session.id);
    await rejectsWith(
      decide(host, session, pending, 'decline'),
      'approval_not_pending',
    );
    assert.equal(decisions(environment).length, 1);
  });

  test(`P1-17 a decision is bound to its session, turn and request (${provider})`, async t => {
    const { host, session, workspace, environment } = await start(
      t,
      provider,
      'fixture:approve\nCreate a marker',
    );
    const [pending] = await waitForPending(host, session.id);
    const { session: other } = await createSession(
      host,
      workspace,
      provider,
      'Another session',
    );
    await waitForSettled(host, other.id);
    const otherTurn = (
      await host.request('sessions.get', { sessionId: other.id })
    ).messages.find(message => message.kind === 'agent');
    assert.ok(otherTurn);
    const attempts = [
      { sessionId: other.id },
      { turnId: '00000000-0000-4000-8000-000000000000' },
      { approvalId: '00000000-0000-4000-8000-000000000001' },
    ];
    for (const change of attempts)
      await rejectsWith(
        host.request('approvals.decide', {
          sessionId: session.id,
          turnId: pending.approval.turnId,
          approvalId: pending.approval.id,
          decision: 'allow',
          ...change,
        }),
        'approval_mismatch',
      );
    await rejectsWith(
      host.request('approvals.decide', {
        sessionId: session.id,
        turnId: pending.approval.turnId,
        approvalId: pending.approval.id,
        decision: 'always',
      }),
      'invalid_params',
    );
    assert.deepEqual(decisions(environment), []);
    await decide(host, session, pending, 'decline');
    await waitForSettled(host, session.id);
    assert.equal(decisions(environment).length, 1);
  });

  test(`P1-17 a decision after Stop is rejected and the approval is closed (${provider})`, async t => {
    const { host, session, environment } = await start(
      t,
      provider,
      'fixture:approve\nCreate a marker',
    );
    const [pending] = await waitForPending(host, session.id);
    await host.request('sessions.stop', { sessionId: session.id });
    const settled = await waitForSettled(host, session.id);
    assert.equal(settled.session.status, 'stopped');
    assert.equal(settled.session.awaitingApproval, false);
    assert.equal(
      settled.messages.find(message => message.id === pending.id).approval
        .status,
      'interrupted',
    );
    await rejectsWith(
      decide(host, session, pending, 'allow'),
      'approval_not_pending',
    );
    assert.deepEqual(decisions(environment), []);
  });
}

test('P1-14 Plan never asks: the call is refused by the CLI and no approval is recorded (claude)', async t => {
  const context = temporaryEnvironment(t);
  const host = await startHost(context.environment, t).ready();
  const { session } = await createSession(
    host,
    context.workspace,
    'claude',
    'fixture:approve\nCreate a marker',
  );
  await waitForSettled(host, session.id);
  assert.deepEqual(await approvalMessages(host, session.id), []);
  assert.match(
    await lastAgentText(host, session.id),
    /Nobody can be asked in this run/,
  );
  assert.ok(!existsSync(join(context.workspace, '.nesvo-next-approved-1')));
});

test('P1-14 Read-only never asks (codex)', async t => {
  const context = temporaryEnvironment(t);
  const host = await startHost(context.environment, t).ready();
  const { session } = await createSession(
    host,
    context.workspace,
    'codex',
    'fixture:approve\nCreate a marker',
  );
  await waitForSettled(host, session.id);
  assert.deepEqual(await approvalMessages(host, session.id), []);
  assert.equal(
    await lastAgentText(host, session.id),
    'Codex fixture had nothing to ask.',
  );
});

for (const [scenario, label] of [
  ['approve-remote', 'on another environment'],
  ['approve-extra', 'that asks for more permissions'],
  ['approve-outside', 'in a folder outside the session'],
])
  test(`P1-17 a Codex approval ${label} is declined and the turn fails visibly`, async t => {
    const { host, session, environment } = await start(
      t,
      'codex',
      `fixture:${scenario}\nRun it`,
    );
    const settled = await waitForSettled(host, session.id);
    assert.equal(settled.session.status, 'failed');
    assert.deepEqual(await approvalMessages(host, session.id), []);
    assert.match(
      settled.messages.at(-1).text,
      /unsupported permissions or an approval outside the active thread and turn/,
    );
    assert.deepEqual(
      decisions(environment).map(entry => entry.decision),
      ['decline'],
    );
  });

test('P1-14 a Codex command approval shows the folder it runs in', async t => {
  const { host, session, workspace } = await start(
    t,
    'codex',
    'fixture:approve\nCreate a marker',
  );
  const [pending] = await waitForPending(host, session.id);
  assert.equal(
    pending.approval.detail,
    `In ${workspace}\n\ntouch nesvo-fixture-marker`,
  );
  await decide(host, session, pending, 'decline');
  await waitForSettled(host, session.id);
});
