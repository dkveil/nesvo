#!/usr/bin/env node
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { createInterface } from 'node:readline';
import {
  MARKDOWN_ATTACK,
  delay,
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
assert.deepEqual(args, ['app-server', '--listen', 'stdio://']);

const send = message => process.stdout.write(`${JSON.stringify(message)}\n`);
const notify = (method, params) => send({ method, params });
const threads = new Map();
let initialized = false;
let initializedNotified = false;
let active = null;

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

const runScenario = async (turn, scenario) => {
  switch (scenario) {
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

const checkReadOnly = params => {
  assert.equal(params.approvalPolicy, 'never');
  assert.ok(isAbsolute(params.cwd));
};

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
    checkReadOnly(params);
    assert.equal(params.sandbox, 'read-only');
    const id = randomUUID();
    threads.set(id, {
      cwd: params.cwd,
      model: params.model ?? 'fixture-codex',
      resumed: false,
    });
    markThread('codex', id);
    return {
      thread: { id, turns: [] },
      model: params.model ?? 'fixture-codex',
      approvalPolicy: 'never',
      sandbox: { type: 'readOnly' },
      cwd: params.cwd,
    };
  },
  'thread/resume': params => {
    checkReadOnly(params);
    assert.ok(
      threadExists('codex', params.threadId),
      'resumed an unknown thread',
    );
    threads.set(params.threadId, { cwd: params.cwd, resumed: true });
    return {
      thread: { id: params.threadId, turns: [] },
      model: 'fixture-codex',
      approvalPolicy: 'never',
      sandbox: { type: 'readOnly' },
      cwd: params.cwd,
    };
  },
  'turn/start': params => {
    const thread = threads.get(params.threadId);
    assert.ok(thread, 'unknown thread');
    assert.equal(params.cwd, thread.cwd);
    assert.equal(params.approvalPolicy, 'never');
    assert.deepEqual(params.sandboxPolicy, {
      type: 'readOnly',
      networkAccess: false,
    });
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
