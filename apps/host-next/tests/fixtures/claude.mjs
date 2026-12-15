#!/usr/bin/env node
import assert from 'node:assert/strict';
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
const write = frame => process.stdout.write(`${JSON.stringify(frame)}\n`);
const option = name => {
  const index = args.indexOf(name);
  return index === -1 ? undefined : args[index + 1];
};
const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];
const MODELS = ['opus', 'sonnet', 'haiku'];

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
      '  --permission-mode <mode>  Permission mode (choices: "acceptEdits", "auto", "default", "plan")',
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
assert.equal(option('--permission-mode'), 'plan');
assert.equal(option('--permission-prompts'), 'none');
assert.ok(args.includes('--strict-mcp-config'));
assert.equal(option('--settings'), '{"disableAllHooks":true}');

const sessionId = option('--session-id');
const resumeId = option('--resume');

if (option('--input-format') === 'stream-json' && !sessionId && !resumeId) {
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

assert.equal(option('--input-format'), 'text');
assert.ok(args.includes('--verbose'));
assert.ok(args.includes('--include-partial-messages'));
assert.equal(option('--tools'), 'Read,Glob,Grep');
assert.equal(option('--allowedTools'), 'Read,Glob,Grep');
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

let prompt = '';
process.stdin.setEncoding('utf8');
for await (const chunk of process.stdin) prompt += chunk;
const scenario = scenarioOf(prompt);
logRun({
  provider: 'claude',
  threadId,
  resume: Boolean(resumeId),
  prompt,
  model,
  effort,
  permissionMode: option('--permission-mode'),
  tools: option('--tools'),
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

switch (scenario) {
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
