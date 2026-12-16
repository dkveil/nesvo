#!/usr/bin/env node
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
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
const write = frame => process.stdout.write(`${JSON.stringify(frame)}\n`);
const option = name => {
  const index = args.indexOf(name);
  return index === -1 ? undefined : args[index + 1];
};
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];
const MODELS = ['opus', 'sonnet', 'haiku'];
const HOST_PROMPTS = process.env.NESVO_NEXT_FIXTURE_HOST_PROMPTS !== '0';
const FULL_ACCESS = process.env.NESVO_NEXT_FIXTURE_FULL_ACCESS === '1';
const PERMISSION_MODES = [
  'acceptEdits',
  'auto',
  ...(FULL_ACCESS ? ['bypassPermissions'] : []),
  'manual',
  'dontAsk',
  'plan',
];
const MODE_ALLOWED = {
  plan: 'Read,Glob,Grep',
  manual: 'Read,Glob,Grep',
  acceptEdits: 'Read,Glob,Grep,TodoWrite',
  auto: 'Read,Glob,Grep,TodoWrite',
  bypassPermissions: 'Read,Glob,Grep,TodoWrite',
};
const WITHHELD = 'EnterPlanMode,ExitPlanMode,AskUserQuestion';

if (args[0] === '--version') {
  process.stdout.write(
    `${process.env.NESVO_NEXT_FIXTURE_VERSION ?? '2.1.328'} (Claude Code fixture)\n`,
  );
  process.exit(0);
}
if (args[0] === '--help') {
  process.stdout.write(
    [
      'Usage: claude [options] [command] [prompt]',
      '  --permission-mode <mode>  Permission mode to use for the session',
      `                            (choices: ${PERMISSION_MODES.map(mode => `"${mode}"`).join(', ')})`,
      ...(HOST_PROMPTS
        ? [
            '  --permission-prompts <target>  Who answers permission prompts with',
            '                                 --print: "host" (the SDK host or',
            '                                 --permission-prompt-tool) or "none"',
            '                                 (choices: "host", "none")',
            '  --permission-prompt-tool <tool>  MCP tool or "stdio" for permission prompts',
          ]
        : [
            '  --permission-prompts <target>  Who answers permission prompts',
            '                                 (choices: "none")',
          ]),
      '  --disallowedTools <tools...>  Tools the model may not use',
      `  --effort <level>          Effort level for the session (${EFFORTS.join(', ')})`,
      '  --model <model>           Model for the session',
      '',
    ].join('\n'),
  );
  process.exit(0);
}
if (args[0] === 'auth' && args[1] === 'status') {
  const auth = process.env.NESVO_NEXT_FIXTURE_AUTH;
  if (auth === 'broken')
    process.stdout.write('Authentication status unavailable\n');
  else if (auth === 'signed-out') {
    process.stdout.write(`${JSON.stringify({ loggedIn: false })}\n`);
    process.exit(1);
  } else
    process.stdout.write(
      `${JSON.stringify({ loggedIn: true, authMethod: 'fixture' })}\n`,
    );
  process.exit(0);
}

assert.equal(args[0], '--print');
assert.equal(option('--output-format'), 'stream-json');
assert.ok(args.includes('--strict-mcp-config'));
assert.equal(option('--settings'), '{"disableAllHooks":true}');

const sessionId = option('--session-id');
const resumeId = option('--resume');

if (option('--input-format') === 'stream-json' && !sessionId && !resumeId) {
  assert.equal(option('--permission-mode'), 'plan');
  assert.equal(option('--permission-prompts'), 'none');
  assert.equal(option('--tools'), '');
  const lines = createInterface({ input: process.stdin });
  for await (const line of lines) {
    const frame = JSON.parse(line);
    if (frame.type !== 'control_request') continue;
    assert.equal(frame.request.subtype, 'initialize');
    write({
      type: 'control_response',
      response: {
        subtype: 'success',
        request_id: frame.request_id,
        response: {
          commands: [],
          models: [
            {
              value: 'default',
              resolvedModel: 'claude-fixture-opus',
              displayName: 'Default (recommended)',
            },
            {
              value: 'opus',
              resolvedModel: 'claude-fixture-opus',
              displayName: 'Opus',
              defaultEffort: 'high',
            },
            { value: 'sonnet', displayName: 'Sonnet', defaultEffort: 'medium' },
            { value: 'haiku', displayName: 'Haiku', supportsEffort: false },
          ],
        },
      },
    });
  }
  process.exit(0);
}

const permissionMode = option('--permission-mode');
const permissionPrompts = option('--permission-prompts');
const hostPrompts = permissionPrompts === 'host';
assert.ok(args.includes('--verbose'));
assert.ok(args.includes('--include-partial-messages'));
assert.ok(
  PERMISSION_MODES.includes(permissionMode),
  `unknown mode ${permissionMode}`,
);
assert.equal(option('--allowedTools'), MODE_ALLOWED[permissionMode]);
if (permissionMode === 'plan') {
  assert.equal(permissionPrompts, 'none');
  assert.equal(option('--input-format'), 'text');
  assert.equal(option('--tools'), 'Read,Glob,Grep');
  assert.equal(option('--disallowedTools'), undefined);
} else {
  assert.equal(option('--tools'), 'default');
  assert.equal(option('--disallowedTools'), WITHHELD);
  if (permissionMode === 'bypassPermissions')
    assert.equal(permissionPrompts, 'none');
  if (permissionMode === 'manual') assert.ok(hostPrompts, 'manual needs host');
  if (hostPrompts) {
    assert.ok(HOST_PROMPTS, 'host prompts are not offered');
    assert.equal(option('--permission-prompt-tool'), 'stdio');
    assert.equal(option('--input-format'), 'stream-json');
  } else {
    assert.equal(permissionPrompts, 'none');
    assert.equal(option('--input-format'), 'text');
  }
}
assert.ok(
  Boolean(sessionId) !== Boolean(resumeId),
  'exactly one of --session-id and --resume',
);
const threadId = sessionId ?? resumeId;
assert.match(threadId, /^[0-9a-f-]{36}$/);
const model = option('--model') ?? 'default';
assert.ok(
  model === 'default' || MODELS.includes(model),
  `unknown model ${model}`,
);
const effort = option('--effort') ?? null;
if (effort) assert.ok(EFFORTS.includes(effort), `unknown effort ${effort}`);
if (resumeId)
  assert.ok(threadExists('claude', resumeId), 'resumed an unknown session');
else assert.ok(!threadExists('claude', sessionId), 'session id already in use');

const frames = [];
const frameWaiters = [];
const nextFrame = () =>
  frames.length
    ? Promise.resolve(frames.shift())
    : new Promise(resolve => frameWaiters.push(resolve));
let prompt = '';
process.stdin.setEncoding('utf8');
if (hostPrompts) {
  const lines = createInterface({ input: process.stdin });
  lines.on('line', line => {
    if (!line.trim()) return;
    const frame = JSON.parse(line);
    const waiter = frameWaiters.shift();
    if (waiter) waiter(frame);
    else frames.push(frame);
  });
  lines.on('close', () => {
    for (const waiter of frameWaiters.splice(0)) waiter(null);
  });
  const initialize = await nextFrame();
  assert.equal(initialize.type, 'control_request');
  assert.equal(initialize.request.subtype, 'initialize');
  write({
    type: 'control_response',
    response: {
      subtype: 'success',
      request_id: initialize.request_id,
      response: {},
    },
  });
  const user = await nextFrame();
  assert.equal(user.type, 'user');
  assert.equal(user.parent_tool_use_id, null);
  assert.equal(user.message.role, 'user');
  prompt = user.message.content;
} else for await (const chunk of process.stdin) prompt += chunk;
const scenario = scenarioOf(prompt);
logRun({
  provider: 'claude',
  threadId,
  resume: Boolean(resumeId),
  prompt,
  model,
  effort,
  permissionMode,
  permissionPrompts,
  permissionPromptTool: option('--permission-prompt-tool') ?? null,
  inputFormat: option('--input-format'),
  tools: option('--tools'),
  allowedTools: option('--allowedTools'),
  disallowedTools: option('--disallowedTools') ?? null,
  cwd: process.cwd(),
});
markThread('claude', threadId);
write({
  type: 'system',
  subtype: 'init',
  session_id: threadId,
  model: `fixture-${model}`,
  tools: ['Read', 'Glob', 'Grep'],
});

let messageCount = 0;
const message = async (chunks, pause = 0) => {
  const id = `msg_${++messageCount}`;
  write({
    type: 'stream_event',
    event: { type: 'message_start', message: { id } },
  });
  write({
    type: 'stream_event',
    event: {
      type: 'content_block_start',
      index: 0,
      content_block: { type: 'text', text: '' },
    },
  });
  for (const text of chunks) {
    write({
      type: 'stream_event',
      event: {
        type: 'content_block_delta',
        index: 0,
        delta: { type: 'text_delta', text },
      },
    });
    if (pause) await delay(pause);
  }
  write({
    type: 'stream_event',
    event: { type: 'content_block_stop', index: 0 },
  });
  write({
    type: 'assistant',
    message: {
      id,
      role: 'assistant',
      content: [{ type: 'text', text: chunks.join('') }],
    },
  });
  return chunks.join('');
};
const result = (text, isError = false, subtype = 'success') =>
  write({
    type: 'result',
    subtype,
    is_error: isError,
    result: text,
    session_id: threadId,
  });

const NOBODY_ASKED = 'Nobody can be asked in this run, so the call was denied.';
let asked = 0;
const askPermission = async (toolName, input) => {
  const index = ++asked;
  const toolUse = `toolu_fixture_ask_${index}`;
  write({
    type: 'assistant',
    message: {
      id: `msg_ask_${index}`,
      content: [{ type: 'tool_use', id: toolUse, name: toolName, input }],
    },
  });
  let decision;
  if (!hostPrompts) decision = { behavior: 'deny', message: NOBODY_ASKED };
  else {
    const requestId = `fixture-permission-${threadId}-${index}`;
    writeHold('claude', { threadId, requestId });
    write({
      type: 'control_request',
      request_id: requestId,
      request: {
        subtype: 'can_use_tool',
        tool_name: toolName,
        input,
        tool_use_id: toolUse,
        decision_reason: 'Fixture asks before acting',
      },
    });
    const frame = await nextFrame();
    assert.ok(frame, 'The host closed input before answering');
    assert.equal(frame.type, 'control_response');
    assert.equal(frame.response.subtype, 'success');
    assert.equal(frame.response.request_id, requestId);
    decision = frame.response.response;
    assert.equal(decision.updatedPermissions, undefined);
    if (decision.behavior === 'allow') {
      assert.deepEqual(decision.updatedInput, input);
      assert.equal(decision.decisionClassification, 'user_temporary');
      assert.notEqual(permissionMode, 'plan');
      writeFileSync(
        toolName === 'Write'
          ? input.file_path
          : join(process.cwd(), `${APPROVED_MARKER}-${index}`),
        toolName === 'Write' ? input.content : 'allowed',
      );
    } else {
      assert.equal(decision.behavior, 'deny');
      assert.equal(decision.decisionClassification, 'user_reject');
      assert.equal(typeof decision.message, 'string');
    }
    logDecision({
      provider: 'claude',
      threadId,
      requestId,
      toolName,
      decision,
    });
  }
  write({
    type: 'user',
    message: {
      content: [
        {
          type: 'tool_result',
          tool_use_id: toolUse,
          is_error: decision.behavior !== 'allow',
          content: decision.behavior === 'allow' ? 'Done.' : decision.message,
        },
      ],
    },
  });
  return decision;
};
const decisionText = decision =>
  decision.behavior === 'allow'
    ? 'Fixture action allowed.'
    : `Fixture action denied: ${decision.message}`;
const BASH_INPUT = {
  command: 'touch nesvo-fixture-marker',
  description: 'Create a marker file',
};

switch (scenario) {
  case 'approve':
    result(
      await message([decisionText(await askPermission('Bash', BASH_INPUT))]),
    );
    break;
  case 'approve-twice': {
    const first = await askPermission('Bash', BASH_INPUT);
    const second = await askPermission('Bash', BASH_INPUT);
    result(await message([`${decisionText(first)} ${decisionText(second)}`]));
    break;
  }
  case 'approve-file':
    result(
      await message([
        decisionText(
          await askPermission('Write', {
            file_path: join(process.cwd(), 'nesvo-fixture-write.txt'),
            content: 'approved',
          }),
        ),
      ]),
    );
    break;
  case 'approve-cancel': {
    assert.ok(hostPrompts, 'approve-cancel needs host prompts');
    const requestId = `fixture-permission-${threadId}-cancel`;
    write({
      type: 'control_request',
      request_id: requestId,
      request: {
        subtype: 'can_use_tool',
        tool_name: 'Bash',
        input: BASH_INPUT,
        decision_reason: 'Fixture asks before acting',
      },
    });
    await delay(300);
    write({ type: 'control_cancel_request', request_id: requestId });
    result(await message(['Fixture withdrew its request.']));
    break;
  }
  case 'stream': {
    await message(['Reading ', 'the project.'], 40);
    const toolId = 'toolu_fixture_read';
    write({
      type: 'stream_event',
      event: { type: 'message_start', message: { id: 'msg_tool' } },
    });
    write({
      type: 'stream_event',
      event: {
        type: 'content_block_start',
        index: 0,
        content_block: {
          type: 'tool_use',
          id: toolId,
          name: 'Read',
          input: {},
        },
      },
    });
    write({
      type: 'assistant',
      message: {
        id: 'msg_tool',
        content: [
          {
            type: 'tool_use',
            id: toolId,
            name: 'Read',
            input: { file_path: 'README.md' },
          },
        ],
      },
    });
    write({
      type: 'assistant',
      parent_tool_use_id: toolId,
      message: {
        id: 'msg_sub',
        content: [{ type: 'text', text: 'Subagent noise' }],
      },
    });
    await delay(60);
    write({
      type: 'user',
      message: {
        content: [
          {
            type: 'tool_result',
            tool_use_id: toolId,
            is_error: false,
            content: 'ok',
          },
        ],
      },
    });
    const text = await message(
      ['Fixture ', 'streamed ', 'reply ', 'in ', 'order.'],
      40,
    );
    result(text);
    break;
  }
  case 'hold':
    writeHold('claude', { threadId });
    await message(['Fixture is waiting.']);
    setInterval(() => {}, 1000);
    await new Promise(() => {});
    break;
  case 'slow': {
    const text = await message(
      Array.from({ length: 15 }, (_, index) => `${index} `),
      100,
    );
    result(text);
    break;
  }
  case 'fail':
    write({
      type: 'assistant',
      error: 'server_error',
      message: {
        id: 'msg_error',
        content: [{ type: 'text', text: 'Fixture upstream is overloaded.' }],
      },
    });
    result('Fixture upstream is overloaded.', true, 'error_during_execution');
    break;
  case 'sign-in':
    write({
      type: 'assistant',
      error: 'authentication_failed',
      message: {
        id: 'msg_error',
        content: [{ type: 'text', text: 'Invalid API key' }],
      },
    });
    result('Invalid API key', true, 'error_during_execution');
    break;
  case 'exit':
    await message(['Partial answer before the crash.']);
    process.exit(73);
    break;
  case 'markdown':
    result(await message([MARKDOWN_ATTACK]));
    break;
  default:
    result(
      await message(
        resumeId
          ? ['Fixture ', 'resumed reply.']
          : ['Fixture ', 'initial reply.'],
        20,
      ),
    );
}
process.exit(0);
