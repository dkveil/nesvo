#!/usr/bin/env node
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';
import { createInterface } from 'node:readline';
import {
  APPROVED_MARKER,
  MARKDOWN_ATTACK,
  delay,
  logDecision,
  logRun,
  markThread,
  scenarioOf,
  threadExists,
  writeHold,
} from './fixture-common.mjs';

const args = process.argv.slice(2);
if (args[0] === '--version') {
  process.stdout.write('codex-cli 0.156.0\n');
  process.exit(0);
}
if (args[0] === 'exec' && args[1] === '--help') {
  const values = [
    'read-only',
    'workspace-write',
    ...(process.env.NESVO_NEXT_FIXTURE_FULL_ACCESS === '1'
      ? ['danger-full-access']
      : []),
  ];
  process.stdout.write(
    `  -s, --sandbox <SANDBOX_MODE>  [possible values: ${values.join(', ')}]\n`,
  );
  process.exit(0);
}
assert.deepEqual(args, ['app-server', '--listen', 'stdio://']);

const SANDBOXES = {
  'read-only': {
    approvalPolicy: 'never',
    policy: () => ({ type: 'readOnly', networkAccess: false }),
  },
  'workspace-write': {
    approvalPolicy: 'untrusted',
    policy: cwd => ({
      type: 'workspaceWrite',
      writableRoots: [cwd],
      networkAccess: false,
      excludeTmpdirEnvVar: true,
      excludeSlashTmp: true,
    }),
  },
  'danger-full-access': {
    approvalPolicy: 'never',
    policy: () => ({ type: 'dangerFullAccess' }),
  },
};

const send = message => process.stdout.write(`${JSON.stringify(message)}\n`);
const notify = (method, params) => send({ method, params });
const threads = new Map();
let initialized = false;
let initializedNotified = false;
let active = null;
const approvals = new Map();
let approvalCount = 0;

const EFFORTS = ['low', 'medium', 'high'].map(reasoningEffort => ({
  reasoningEffort,
  description: reasoningEffort,
}));
const MODELS = [
  {
    id: 'catalog-1',
    model: 'fixture-codex',
    displayName: 'Codex fixture',
    hidden: false,
    isDefault: true,
    supportedReasoningEfforts: EFFORTS,
    defaultReasoningEffort: 'medium',
  },
  {
    id: 'catalog-2',
    model: 'fixture-codex-mini',
    displayName: 'Codex fixture mini',
    hidden: false,
    isDefault: false,
    supportedReasoningEfforts: EFFORTS.slice(0, 2),
    defaultReasoningEffort: 'low',
  },
  {
    id: 'catalog-3',
    model: 'fixture-codex-hidden',
    displayName: 'Hidden',
    hidden: true,
    isDefault: false,
    supportedReasoningEfforts: [],
    defaultReasoningEffort: null,
  },
];

const agentText = async (turn, itemId, chunks, pause = 0) => {
  notify('item/started', {
    threadId: turn.threadId,
    turnId: turn.id,
    item: { id: itemId, type: 'agentMessage', text: '' },
  });
  for (const delta of chunks) {
    notify('item/agentMessage/delta', {
      threadId: turn.threadId,
      turnId: turn.id,
      itemId,
      delta,
    });
    if (pause) await delay(pause);
  }
  notify('item/completed', {
    threadId: turn.threadId,
    turnId: turn.id,
    item: { id: itemId, type: 'agentMessage', text: chunks.join('') },
  });
};
const complete = (turn, status = 'completed', error = null) => {
  if (active !== turn) return;
  active = null;
  notify('turn/completed', {
    threadId: turn.threadId,
    turn: { id: turn.id, status, error, items: [] },
  });
};

const requestApproval = async (turn, kind) => {
  const thread = threads.get(turn.threadId);
  const index = ++approvalCount;
  const id = `fixture-approval-${randomUUID()}`;
  const itemId = `item-${kind}-${randomUUID()}`;
  if (kind === 'file')
    notify('item/started', {
      threadId: turn.threadId,
      turnId: turn.id,
      item: {
        id: itemId,
        type: 'fileChange',
        changes: [
          {
            path: join(thread.cwd, 'nesvo-fixture-write.txt'),
            kind: { type: 'add' },
            diff: '+approved fixture marker',
          },
        ],
        status: 'inProgress',
      },
    });
  writeHold('codex', { threadId: turn.threadId, requestId: id });
  const answered = new Promise(resolve => approvals.set(id, { kind, resolve }));
  send({
    id,
    method:
      kind === 'command'
        ? 'item/commandExecution/requestApproval'
        : 'item/fileChange/requestApproval',
    params: {
      threadId: turn.threadId,
      turnId: turn.id,
      itemId,
      startedAtMs: Date.now(),
      reason: 'Fixture approval boundary check',
      ...(kind === 'command'
        ? {
            kind: 'command',
            command: 'touch nesvo-fixture-marker',
            cwd: thread.cwd,
            environmentId: 'local',
            commandActions: [],
          }
        : { grantRoot: null }),
    },
  });
  const decision = await answered;
  logDecision({
    provider: 'codex',
    threadId: turn.threadId,
    requestId: id,
    kind,
    decision,
  });
  if (decision === 'accept') {
    assert.equal(thread.sandbox, 'workspace-write');
    writeFileSync(
      kind === 'file'
        ? join(thread.cwd, 'nesvo-fixture-write.txt')
        : join(thread.cwd, `${APPROVED_MARKER}-${index}`),
      'allowed',
    );
  }
  return decision;
};

const runScenario = async (turn, scenario) => {
  switch (scenario) {
    case 'approve':
    case 'approve-file':
    case 'approve-twice':
      if (threads.get(turn.threadId).sandbox !== 'workspace-write') {
        await agentText(turn, 'item-final', [
          'Codex fixture had nothing to ask.',
        ]);
        return complete(turn);
      }
  }
  switch (scenario) {
    case 'approve-remote':
    case 'approve-extra':
    case 'approve-outside': {
      const cwd = threads.get(turn.threadId).cwd;
      const unsupported = {
        'approve-remote': { cwd, environmentId: 'remote-fixture' },
        'approve-extra': {
          cwd,
          additionalPermissions: { network: { enabled: true } },
        },
        'approve-outside': { cwd: dirname(cwd) },
      }[scenario];
      const id = `fixture-approval-${randomUUID()}`;
      approvals.set(id, {
        kind: 'command',
        resolve: decision =>
          logDecision({ provider: 'codex', requestId: id, decision }),
      });
      send({
        id,
        method: 'item/commandExecution/requestApproval',
        params: {
          threadId: turn.threadId,
          turnId: turn.id,
          itemId: 'item-remote',
          command: 'touch nesvo-fixture-marker',
          ...unsupported,
        },
      });
      return;
    }
    case 'approve':
    case 'approve-file': {
      const kind = scenario === 'approve' ? 'command' : 'file';
      const decision = await requestApproval(turn, kind);
      await agentText(turn, 'item-final', [
        `Codex fixture ${kind} ${decision === 'accept' ? 'accepted' : 'declined'}.`,
      ]);
      return complete(turn);
    }
    case 'approve-twice': {
      const first = await requestApproval(turn, 'command');
      const second = await requestApproval(turn, 'command');
      await agentText(turn, 'item-final', [
        `Codex fixture first ${first}, second ${second}.`,
      ]);
      return complete(turn);
    }
    case 'approve-cancel': {
      const id = `fixture-approval-${randomUUID()}`;
      approvals.set(id, { kind: 'command', resolve: () => {} });
      send({
        id,
        method: 'item/commandExecution/requestApproval',
        params: {
          threadId: turn.threadId,
          turnId: turn.id,
          itemId: 'item-cancel',
          reason: 'Fixture approval boundary check',
          command: 'touch nesvo-fixture-marker',
          cwd: threads.get(turn.threadId).cwd,
        },
      });
      await delay(300);
      approvals.delete(id);
      notify('serverRequest/resolved', {
        threadId: turn.threadId,
        requestId: id,
      });
      await agentText(turn, 'item-final', [
        'Codex fixture withdrew its request.',
      ]);
      return complete(turn);
    }
    case 'stream': {
      await agentText(turn, 'item-1', ['Reading ', 'the project.'], 40);
      const command = {
        id: 'item-cmd',
        type: 'commandExecution',
        command: 'cat README.md',
        status: 'inProgress',
      };
      notify('item/started', {
        threadId: turn.threadId,
        turnId: turn.id,
        item: command,
      });
      await delay(60);
      notify('item/completed', {
        threadId: turn.threadId,
        turnId: turn.id,
        item: { ...command, status: 'completed', exitCode: 0 },
      });
      await agentText(
        turn,
        'item-2',
        ['Codex fixture ', 'streamed ', 'reply ', 'in ', 'order.'],
        40,
      );
      return complete(turn);
    }
    case 'hold':
      writeHold('codex', { threadId: turn.threadId });
      notify('item/started', {
        threadId: turn.threadId,
        turnId: turn.id,
        item: { id: 'item-1', type: 'agentMessage', text: '' },
      });
      notify('item/agentMessage/delta', {
        threadId: turn.threadId,
        turnId: turn.id,
        itemId: 'item-1',
        delta: 'Codex fixture is waiting.',
      });
      return;
    case 'slow':
      await agentText(
        turn,
        'item-1',
        Array.from({ length: 15 }, (_, index) => `${index} `),
        100,
      );
      return complete(turn);
    case 'fail':
      notify('error', {
        threadId: turn.threadId,
        turnId: turn.id,
        willRetry: false,
        error: {
          message: 'Fixture upstream is overloaded.',
          codexErrorInfo: 'internalServerError',
        },
      });
      return complete(turn, 'failed', {
        message: 'Fixture upstream is overloaded.',
        codexErrorInfo: 'internalServerError',
      });
    case 'sign-in':
      return complete(turn, 'failed', {
        message: 'Unauthorized',
        codexErrorInfo: 'unauthorized',
      });
    case 'exit':
      notify('item/started', {
        threadId: turn.threadId,
        turnId: turn.id,
        item: { id: 'item-1', type: 'agentMessage', text: '' },
      });
      notify('item/agentMessage/delta', {
        threadId: turn.threadId,
        turnId: turn.id,
        itemId: 'item-1',
        delta: 'Partial answer before the crash.',
      });
      await delay(20);
      process.exit(73);
      return;
    case 'markdown':
      await agentText(turn, 'item-1', [MARKDOWN_ATTACK]);
      return complete(turn);
    default:
      await agentText(
        turn,
        'item-1',
        turn.resumed
          ? ['Codex fixture ', 'resumed reply.']
          : ['Codex fixture ', 'initial reply.'],
        20,
      );
      return complete(turn);
  }
};

const checkPolicy = params => {
  const sandbox = SANDBOXES[params.sandbox];
  assert.ok(sandbox, `unknown sandbox ${params.sandbox}`);
  if (params.sandbox === 'danger-full-access')
    assert.equal(process.env.NESVO_NEXT_FIXTURE_FULL_ACCESS, '1');
  assert.equal(params.approvalPolicy, sandbox.approvalPolicy);
  assert.equal(
    params.approvalsReviewer,
    params.sandbox === 'workspace-write' ? 'user' : undefined,
  );
  assert.ok(isAbsolute(params.cwd));
  return sandbox;
};
const policyResponse = (params, sandbox) => ({
  approvalPolicy: params.approvalPolicy,
  sandbox: sandbox.policy(params.cwd),
  cwd: params.cwd,
});

const handlers = {
  initialize: params => {
    assert.equal(initialized, false);
    assert.equal(params.clientInfo.name, 'nesvo');
    initialized = true;
    return {
      userAgent: `codex_cli_rs/${process.env.NESVO_NEXT_FIXTURE_CODEX_VERSION ?? '0.156.0'} (fixture)`,
    };
  },
  'account/read': () => {
    const auth = process.env.NESVO_NEXT_FIXTURE_AUTH;
    if (auth === 'signed-out')
      return { account: null, requiresOpenaiAuth: true };
    if (auth === 'broken')
      return { account: { type: 'unknownKind' }, requiresOpenaiAuth: true };
    return {
      account: { type: 'chatgpt', planType: 'plus' },
      requiresOpenaiAuth: true,
    };
  },
  'model/list': params => {
    assert.equal(params.includeHidden, false);
    return { data: MODELS.filter(model => !model.hidden), nextCursor: null };
  },
  'thread/start': params => {
    const sandbox = checkPolicy(params);
    const id = randomUUID();
    threads.set(id, {
      cwd: params.cwd,
      model: params.model ?? 'fixture-codex',
      resumed: false,
      sandbox: params.sandbox,
    });
    markThread('codex', id);
    return {
      thread: { id, turns: [] },
      model: params.model ?? 'fixture-codex',
      ...policyResponse(params, sandbox),
    };
  },
  'thread/resume': params => {
    const sandbox = checkPolicy(params);
    assert.ok(
      threadExists('codex', params.threadId),
      'resumed an unknown thread',
    );
    threads.set(params.threadId, {
      cwd: params.cwd,
      resumed: true,
      sandbox: params.sandbox,
    });
    return {
      thread: { id: params.threadId, turns: [] },
      model: 'fixture-codex',
      ...policyResponse(params, sandbox),
    };
  },
  'turn/start': params => {
    const thread = threads.get(params.threadId);
    assert.ok(thread, 'unknown thread');
    assert.equal(params.cwd, thread.cwd);
    const sandbox = SANDBOXES[thread.sandbox];
    assert.equal(params.approvalPolicy, sandbox.approvalPolicy);
    assert.equal(
      params.approvalsReviewer,
      thread.sandbox === 'workspace-write' ? 'user' : undefined,
    );
    assert.deepEqual(params.sandboxPolicy, sandbox.policy(thread.cwd));
    assert.equal(params.input[0].type, 'text');
    const prompt = params.input[0].text;
    const turn = {
      id: randomUUID(),
      threadId: params.threadId,
      resumed: thread.resumed,
    };
    active = turn;
    logRun({
      provider: 'codex',
      threadId: params.threadId,
      resume: thread.resumed,
      prompt,
      model: params.model ?? 'default',
      effort: params.effort ?? null,
      sandbox: params.sandboxPolicy.type,
      sandboxMode: thread.sandbox,
      approvalPolicy: params.approvalPolicy,
      sandboxPolicy: params.sandboxPolicy,
      cwd: params.cwd,
    });
    setTimeout(() => {
      notify('turn/started', {
        threadId: turn.threadId,
        turn: { id: turn.id, status: 'inProgress' },
      });
      void runScenario(turn, scenarioOf(prompt));
    }, 5);
    return { turn: { id: turn.id, status: 'inProgress', items: [] } };
  },
  'turn/interrupt': params => {
    assert.ok(
      active &&
        params.turnId === active.id &&
        params.threadId === active.threadId,
    );
    const turn = active;
    setTimeout(() => complete(turn, 'interrupted'), 5);
    return {};
  },
};

const lines = createInterface({ input: process.stdin });
for await (const line of lines) {
  const message = JSON.parse(line);
  if (message.method === undefined && approvals.has(message.id)) {
    const approval = approvals.get(message.id);
    approvals.delete(message.id);
    assert.deepEqual(Object.keys(message.result), ['decision']);
    assert.ok(['accept', 'decline'].includes(message.result.decision));
    approval.resolve(message.result.decision);
    continue;
  }
  if (message.method === 'initialized' && message.id === undefined) {
    initializedNotified = true;
    continue;
  }
  if (message.id === undefined) continue;
  try {
    const handler = handlers[message.method];
    if (!handler)
      throw Object.assign(new Error(`Unexpected method ${message.method}`), {
        code: -32601,
      });
    if (message.method !== 'initialize')
      assert.ok(initializedNotified, 'initialized notification missing');
    send({ id: message.id, result: handler(message.params ?? {}) });
  } catch (error) {
    send({
      id: message.id,
      error: { code: error.code ?? -32000, message: error.message },
    });
  }
}
process.exit(0);
