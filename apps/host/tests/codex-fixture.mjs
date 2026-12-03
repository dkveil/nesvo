import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, isAbsolute, join } from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as delay } from 'node:timers/promises';
import { parse as parseToml } from 'smol-toml';

const args = process.argv.slice(2);
if (args[0] === 'exec' && args[1] === '--help') {
  if (process.env.NESVO_TEST_FULL_ACCESS === '1')
    process.stdout.write(
      '--sandbox <MODE>  [possible values: read-only, workspace-write, danger-full-access]\n',
    );
  process.exit(0);
}
if (process.env.NESVO_FIXTURE_PROFILE_LOG) {
  const { appendFileSync } = await import('node:fs');
  appendFileSync(
    process.env.NESVO_FIXTURE_PROFILE_LOG,
    JSON.stringify({ provider: 'Codex', directory: process.env.CODEX_HOME }) +
      '\n',
  );
}
const emit = value => process.stdout.write(JSON.stringify(value) + '\n');
const runEnvironment = () => ({
  NESVO_RUN_ID: process.env.NESVO_RUN_ID ?? null,
  NESVO_PROJECT_ROOT: process.env.NESVO_PROJECT_ROOT ?? null,
});
const isolatedConfig = {
  mcp_servers: {},
  features: {
    hooks: false,
    plugins: false,
    apps: false,
    multi_agent: false,
    multi_agent_v2: false,
  },
};

let threadConfig = {};
const effectiveConfig = (config = {}) => {
  const file = join(process.env.CODEX_HOME ?? '\0', 'config.toml');
  const configured = existsSync(file)
    ? (parseToml(readFileSync(file, 'utf8')).mcp_servers ?? {})
    : {};
  const overrides = args.flatMap((value, index) =>
    args[index - 1] === '-c' ? [value] : [],
  );
  const disabledFeatures = new Set(
    args.flatMap((value, index) =>
      args[index - 1] === '--disable' ? [value] : [],
    ),
  );
  const merged = { ...configured };
  for (const [key, value] of Object.entries(config)) {
    const [table, name, option] = key.split('.');
    if (table !== 'mcp_servers' || !name) continue;
    merged[name] = {
      ...merged[name],
      ...(option ? { [option]: value } : value),
    };
  }
  const servers = Object.fromEntries(
    Object.entries(merged).map(([name, server]) => [
      name,
      {
        ...server,
        enabled: overrides.includes(`mcp_servers.${name}.enabled=false`)
          ? false
          : (server.enabled ?? true),
      },
    ]),
  );
  return {
    ...isolatedConfig,
    ...(overrides.find(value => value.startsWith('approval_policy='))
      ? JSON.parse(
          JSON.stringify(
            parseToml(
              overrides.find(value => value.startsWith('approval_policy=')),
            ),
          ),
        )
      : {}),
    mcp_servers: servers,
    hooks: config.hooks ?? {},
    features: {
      ...isolatedConfig.features,
      hooks: !disabledFeatures.has('hooks') && disabledFeatures.size > 0,
      shell_tool: !disabledFeatures.has('shell_tool'),
    },
  };
};

if (args.length === 1 && args[0] === '--version') {
  console.log('codex-cli 0.156.0');
} else if (process.env.NESVO_TEST_MCP_AUTH && args.includes('mcp')) {
  const [command, name] = args.slice(args.indexOf('mcp') + 1);
  assert.equal(name, 'fixture-oauth');
  const marker = join(process.env.NESVO_TEST_MCP_AUTH, 'codex-authorized');
  if (command === 'login') writeFileSync(marker, '');
  else {
    assert.equal(command, 'logout');
    unlinkSync(marker);
  }
  console.log('fixture-private-oauth-output');
} else {
  assert.equal(args[0], 'app-server');
  for (let index = 1; index < args.length; index += 2) {
    assert.ok(
      ['--listen', '--disable', '-c', '--config'].includes(args[index]),
    );
    assert.ok(args[index + 1]);
    if (args[index] === '--listen') assert.equal(args[index + 1], 'stdio://');
  }
  const lines = createInterface({ input: process.stdin });
  let initialized = false;
  let acknowledged = false;
  let experimentalApi = false;
  let thread;
  let current;
  let skillsDirectory;
  let selectedSkills;
  let extraRoots = [];
  const methods = [];
  const forbiddenSkillMethods = new Set([
    'account/read',
    'model/list',
    'thread/start',
    'thread/resume',
    'thread/fork',
    'turn/start',
  ]);
  const skillsTrace = (directory, method, extra = {}) => {
    if (process.env.NESVO_CODEX_FIXTURE_SKILLS_LOG)
      writeFileSync(
        process.env.NESVO_CODEX_FIXTURE_SKILLS_LOG,
        JSON.stringify({
          directory,
          method,
          methods,
          pid: process.pid,
          ...extra,
        }) + '\n',
        { flag: 'a' },
      );
  };
  const approvals = new Map();
  const delegations = new Map();
  const controlCalls = new Map();
  const callControl = (tool, callId, args) =>
    new Promise(resolve => {
      const id = `fixture-control-${randomUUID()}`;
      controlCalls.set(id, resolve);
      emit({
        id,
        method: 'item/tool/call',
        params: scoped({ callId, namespace: 'nesvo', tool, arguments: args }),
      });
    });
  const runControl = async calls => {
    const results = [];
    let lastCursor = 0;
    for (const call of calls) {
      if (call.arguments?.cursor === '$cursor')
        call.arguments.cursor = lastCursor;
      const reply = await callControl(
        call.tool,
        call.id ?? randomUUID(),
        call.arguments ?? {},
      );
      const result =
        reply.success || reply.contentItems[0].text.startsWith('{')
          ? JSON.parse(reply.contentItems[0].text)
          : { error: reply.contentItems[0].text };
      if (typeof result.cursor === 'number') lastCursor = result.cursor;
      results.push({ tool: call.tool, success: reply.success, result });
    }
    const body =
      calls.length === 1 && calls[0].fixtureReply === 'receipt'
        ? JSON.stringify(results[0].result, null, 2)
        : JSON.stringify(results);
    delta(body);
    complete(body);
  };
  const requestWorkerFeedback = async () => {
    for (let attempt = 0; attempt < 60 && !current.completed; attempt++) {
      const reply = await callControl('session_children', randomUUID(), {});
      const child = JSON.parse(reply.contentItems[0].text).sessions.find(
        session => session.title === 'Fixture worker A' && session.runId,
      );
      if (child) {
        for (const text of [
          'Discard this feedback.',
          'Check only the example.',
        ]) {
          const result = await callControl('session_steer', randomUUID(), {
            sessionId: child.sessionId,
            expectedRunId: child.runId,
            text,
          });
          assert.equal(
            JSON.parse(result.contentItems[0].text).status,
            'awaiting-owner',
          );
        }
        return;
      }
      await delay(100);
    }
  };
  const response = (id, result) => emit({ id, result });
  const notify = (method, params) => emit({ method, params });
  const statePath = id => {
    const directory = process.env.NESVO_CODEX_FIXTURE_STATE_DIR ?? thread.cwd;
    mkdirSync(directory, { recursive: true });
    return join(directory, `.nesvo-codex-fixture-${id}.json`);
  };
  const policy = () =>
    thread.fullAccess
      ? { type: 'dangerFullAccess' }
      : thread.supervised
        ? {
            type: 'workspaceWrite',
            writableRoots: [thread.cwd],
            networkAccess: false,
            excludeTmpdirEnvVar: true,
            excludeSlashTmp: true,
          }
        : { type: 'readOnly', networkAccess: false };
  const scoped = extra => ({
    threadId: thread.id,
    turnId: current.id,
    ...extra,
  });
  const tokenUsage = (last, total) =>
    notify(
      'thread/tokenUsage/updated',
      scoped({
        tokenUsage: {
          modelContextWindow: 200000,
          last: { reasoningOutputTokens: 0, totalTokens: 0, ...last },
          total: { reasoningOutputTokens: 0, totalTokens: 0, ...total },
        },
      }),
    );
  const complete = (text, durationMs = null) => {
    if (!current || current.completed) return;
    current.completed = true;
    notify(
      'item/completed',
      scoped({
        item: {
          id: current.itemId,
          type: 'agentMessage',
          text,
          phase: 'final_answer',
          memoryCitation: null,
          delivery: null,
          questions: null,
        },
      }),
    );
    notify('turn/completed', {
      threadId: thread.id,
      turn: {
        id: current.id,
        status: 'completed',
        items: [],
        error: null,
        durationMs,
      },
    });
  };
  const delta = text =>
    notify(
      'item/agentMessage/delta',
      scoped({ itemId: current.itemId, delta: text }),
    );
  const tool = (phase, item) => notify(`item/${phase}`, scoped({ item }));
  const commandItem = (suffix, extra = {}) => ({
    id: `fixture-command-${suffix}-${current.id}`,
    type: 'commandExecution',
    command: 'printf count=5',
    commandActions: [],
    cwd: thread.cwd,
    status: 'inProgress',
    aggregatedOutput: '',
    ...extra,
  });
  const hold = async workerLabel => {
    const child = spawn(
      process.execPath,
      ['-e', 'setInterval(() => {}, 1000)'],
      {
        env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
        stdio: 'ignore',
        windowsHide: true,
        detached: process.platform === 'linux',
      },
    );
    await new Promise((resolve, reject) => {
      child.once('spawn', resolve);
      child.once('error', reject);
    });
    assert.ok(process.env.NESVO_CODEX_FIXTURE_PID_FILE);
    const pids = JSON.stringify({
      pid: process.pid,
      childPid: child.pid,
      sessionId: thread.id,
    });
    writeFileSync(process.env.NESVO_CODEX_FIXTURE_PID_FILE, pids);
    tool('started', commandItem('hold', { command: 'wait for cancellation' }));
    if (process.env.NESVO_CODEX_FIXTURE_PID_DIR) {
      mkdirSync(process.env.NESVO_CODEX_FIXTURE_PID_DIR, { recursive: true });
      writeFileSync(
        join(process.env.NESVO_CODEX_FIXTURE_PID_DIR, `${thread.id}.json`),
        pids,
      );
    }
    delta(
      workerLabel
        ? `Codex worker ${workerLabel} is waiting.`
        : 'Codex fixture is waiting.',
    );
    if (workerLabel) {
      let tick = 0;
      setInterval(() => delta(` ${workerLabel}:${++tick}`), 120);
    }
  };
  const delegate = variant => {
    const worker = (label, task) => ({
      title: `Fixture worker ${label.toUpperCase()}`,
      task: `fixture:worker-${task}:${label}`,
      scope: `Inspect area ${label.toUpperCase()} only`,
      directory: '.',
      provider: 'Codex',
      model: 'fixture-codex',
      mode: 'read-only',
    });
    let workers = [worker('a', 'complete'), worker('b', 'hold')];
    if (variant === 'two-hold')
      workers = [worker('a', 'hold'), worker('b', 'hold')];
    else if (variant === 'steering')
      workers = [{ ...worker('a', 'hold'), task: 'fixture:steer-native' }];
    else if (variant === 'mixed')
      workers = [worker('a', 'complete'), worker('b', 'fail')];
    else if (variant === 'recursive') workers = [worker('a', 'recursive')];
    else if (variant === 'plan')
      workers = [
        { ...worker('a', 'plan'), mode: 'supervised', planFirst: true },
      ];
    else if (variant === 'writable')
      workers = [
        {
          ...worker('a', 'complete'),
          task: 'fixture:review-write',
          mode: 'supervised',
        },
      ];
    else if (variant === 'writable-pending')
      workers = [
        {
          ...worker('a', 'complete'),
          task: 'fixture:review-write',
          mode: 'supervised',
          directory: 'write-worker',
        },
        { ...worker('b', 'hold'), directory: 'read-worker' },
      ];
    else if (variant === 'too-many')
      workers.push(worker('c', 'complete'), worker('d', 'complete'));
    else if (variant === 'git' || variant === 'git-legacy')
      workers = ['a', 'b'].map(letter => ({
        ...worker(letter, 'complete'),
        task: `fixture:worker-commit:${letter}`,
        mode: 'supervised',
      }));
    else if (variant === 'escape')
      workers = [{ ...worker('a', 'complete'), directory: '../outside' }];
    else if (variant === 'symlink')
      workers = [{ ...worker('a', 'complete'), directory: 'outside-link' }];
    else if (variant === 'overlap') workers[1].mode = 'supervised';
    else if (variant === 'unlisted-mode')
      workers = [{ ...worker('a', 'complete'), mode: 'auto' }];
    const id = `fixture-delegation-${randomUUID()}`;
    delegations.set(id, true);
    emit({
      id,
      method: 'item/tool/call',
      params: scoped({
        callId: randomUUID(),
        namespace: variant === 'git-legacy' ? null : 'nesvo',
        tool: variant === 'git-legacy' ? 'nesvo_delegate' : 'session_delegate',
        arguments: { workers },
      }),
    });
  };
  const requestApproval = (kind, variant) => {
    const id = `fixture-approval-${randomUUID()}`;
    const itemId = `fixture-${kind}-${randomUUID()}`;
    const path = join(
      thread.cwd,
      `.nesvo-codex-action-${thread.id}-${kind}.json`,
    );
    approvals.set(id, { kind, path });
    if (kind === 'file' && variant !== 'missing-changes') {
      notify(
        'item/started',
        scoped({
          item: {
            id: itemId,
            type: 'fileChange',
            changes: [
              { path, kind: { type: 'add' }, diff: '+approved fixture marker' },
            ],
            status: 'inProgress',
          },
        }),
      );
    }
    emit({
      id,
      method:
        kind === 'command'
          ? 'item/commandExecution/requestApproval'
          : 'item/fileChange/requestApproval',
      params: scoped({
        itemId,
        startedAtMs: Date.now(),
        reason: 'Fixture approval boundary check',
        ...(kind === 'command'
          ? {
              kind: 'command',
              ...(variant === 'missing-command'
                ? {}
                : {
                    command:
                      variant === 'oversize'
                        ? 'x'.repeat(100_001)
                        : variant?.startsWith('run:')
                          ? variant.slice('run:'.length)
                          : 'fixture write approved marker',
                  }),
              cwd: thread.cwd,
              environmentId:
                variant === 'remote-environment' ? 'remote-fixture' : 'local',
              commandActions: [],
            }
          : { grantRoot: null }),
      }),
    });
  };
  const handle = async message => {
    if (!message.method) {
      if (controlCalls.has(message.id)) {
        const resolve = controlCalls.get(message.id);
        controlCalls.delete(message.id);
        assert.equal(message.result.contentItems.length, 1);
        assert.equal(message.result.contentItems[0].type, 'inputText');
        resolve(message.result);
        return;
      }
      if (delegations.has(message.id)) {
        delegations.delete(message.id);
        assert.equal(message.result.contentItems.length, 1);
        assert.equal(message.result.contentItems[0].type, 'inputText');
        const text = message.result.contentItems[0].text;
        let result;
        try {
          result = JSON.parse(text);
          if (!message.result.success && !result.error)
            result.error = result.message;
        } catch {
          result = { error: text };
        }
        const body = `Codex delegation results: ${JSON.stringify(result)}`;
        delta('Codex delegation results: ');
        setTimeout(() => {
          delta(JSON.stringify(result));
          complete(body);
        }, 100);
        return;
      }
      const approval = approvals.get(message.id);
      assert.ok(
        approval,
        'Approval response must match an outstanding native request',
      );
      if (approval.kind === 'mcp') {
        assert.deepEqual(message.result, { action: 'accept', content: {} });
        approvals.delete(message.id);
        complete('Codex fixture MCP accepted once.');
        return;
      }
      assert.deepEqual(Object.keys(message.result), ['decision']);
      assert.ok(
        ['accept', 'decline', 'cancel'].includes(message.result.decision),
      );
      approvals.delete(message.id);
      if (message.result.decision === 'accept') {
        assert.equal(
          thread.supervised,
          true,
          'Read-only sessions must never accept operations',
        );
        writeFileSync(
          approval.path,
          JSON.stringify({
            requestId: message.id,
            kind: approval.kind,
            decision: 'accept',
          }),
        );
      }
      complete(
        `Codex fixture ${approval.kind} ${message.result.decision === 'accept' ? 'accepted' : 'declined'}.`,
      );
      return;
    }
    const { id, method, params } = message;
    methods.push(method);
    if (skillsDirectory) {
      assert.equal(
        /^(?:account|model)\//.test(method),
        false,
        'Skill inspection must keep the isolated execution peer',
      );
      skillsTrace(
        skillsDirectory,
        method,
        method === 'turn/start' ? { input: params.input } : {},
      );
    }
    if (method === 'initialize') {
      assert.equal(initialized, false);
      assert.equal(params.clientInfo.name, 'nesvo');
      initialized = true;
      experimentalApi = params.capabilities.experimentalApi;
      assert.equal(typeof experimentalApi, 'boolean');
      response(id, {
        userAgent: 'codex_cli_rs/0.156.0 (fixture)',
        platformFamily: process.platform,
        platformOs: process.platform,
      });
      return;
    }
    assert.ok(initialized);
    if (method === 'initialized') {
      acknowledged = true;
      return;
    }
    assert.ok(acknowledged, 'Client must acknowledge initialization');
    if (method === 'account/read') {
      assert.equal(params.refreshToken, false);
      response(id, {
        account: {
          type: 'chatgpt',
          email: 'fixture@example.invalid',
          planType: 'plus',
        },
        requiresOpenaiAuth: true,
      });
    } else if (method === 'account/rateLimits/read') {
      assert.deepEqual(params, {});
      assert.deepEqual(methods, [
        'initialize',
        'initialized',
        'account/read',
        'account/rateLimits/read',
      ]);
      if (process.env.NESVO_FIXTURE_USAGE_LOG)
        writeFileSync(
          process.env.NESVO_FIXTURE_USAGE_LOG,
          JSON.stringify({ provider: 'Codex', pid: process.pid, methods }) +
            '\n',
          { flag: 'a' },
        );
      const control = process.env.NESVO_FIXTURE_USAGE_CONTROL
        ? JSON.parse(
            readFileSync(process.env.NESVO_FIXTURE_USAGE_CONTROL, 'utf8'),
          )
        : {};
      await new Promise(resolve => setTimeout(resolve, 150));
      response(id, {
        rateLimits: {
          limitId: 'codex',
          limitName: 'Codex',
          primary:
            control.Codex === 'unavailable'
              ? null
              : {
                  usedPercent: control.Codex === 'exhausted' ? 100 : 25,
                  windowDurationMins: 300,
                  resetsAt:
                    Date.parse(
                      control.Codex === 'exhausted'
                        ? '2099-01-02T03:04:05.000Z'
                        : '2030-01-02T03:04:05.000Z',
                    ) / 1000,
                },
          secondary:
            control.Codex === 'unavailable'
              ? null
              : {
                  usedPercent: 40,
                  windowDurationMins: 10080,
                  resetsAt: Date.parse('2030-01-07T03:04:05.000Z') / 1000,
                },
        },
        rateLimitsByLimitId:
          control.Codex === 'other-group-exhausted'
            ? {
                codex: {
                  limitId: 'codex',
                  limitName: 'Codex',
                  primary: {
                    usedPercent: 25,
                    windowDurationMins: 300,
                    resetsAt: Date.parse('2030-01-02T03:04:05.000Z') / 1000,
                  },
                  secondary: null,
                },
                'codex:other': {
                  limitId: 'codex:other',
                  limitName: 'Other model',
                  primary: {
                    usedPercent: 100,
                    windowDurationMins: 300,
                    resetsAt: Date.parse('2099-01-02T03:04:05.000Z') / 1000,
                  },
                  secondary: null,
                },
              }
            : null,
        ordinaryUsageAllowed:
          control.Codex === 'exhausted' ||
          control.Codex === 'other-group-exhausted'
            ? false
            : true,
      });
    } else if (method === 'experimentalFeature/list') {
      response(id, {
        data: process.env.NESVO_CODEX_FIXTURE_MCP_APPROVAL
          ? [{ name: 'tool_call_mcp_elicitation', enabled: true }]
          : [],
        nextCursor: null,
      });
    } else if (method === 'hooks/list') {
      emit({ id, error: { code: -32601, message: 'Not supported' } });
    } else if (
      method === 'mcpServerStatus/list' &&
      process.env.NESVO_FIXTURE_MCP_GRANT_SCHEMA
    ) {
      assert.equal(params.serverName, 'search');
      assert.equal(params.detail, 'toolsAndAuthOnly');
      if (params.threadId) assert.equal(params.threadId, thread?.id);
      response(id, {
        data: [
          {
            name: 'search',
            runtimeStatus: 'connected',
            serverCapabilities: { tools: {} },
            tools: {
              lookup: {
                name: 'lookup',
                inputSchema: JSON.parse(
                  readFileSync(
                    process.env.NESVO_FIXTURE_MCP_GRANT_SCHEMA,
                    'utf8',
                  ),
                ),
                annotations: { readOnlyHint: true },
              },
            },
          },
        ],
        nextCursor: null,
      });
    } else if (
      method === 'mcpServerStatus/list' &&
      process.env.NESVO_TEST_MCP_AUTH
    ) {
      assert.equal(params.detail, 'toolsAndAuthOnly');
      assert.ok(args.includes('hooks'));
      assert.ok(args.some(value => value.startsWith('projects=')));
      const authorized = existsSync(
        join(process.env.NESVO_TEST_MCP_AUTH, 'codex-authorized'),
      );
      const statuses = {
        'fixture-ready': { serverInfo: { name: 'fixture' } },
        'fixture-oauth': authorized
          ? { runtimeStatus: 'connected', authStatus: 'oAuth' }
          : {
              runtimeStatus: 'authenticationRequired',
              authStatus: 'notLoggedIn',
            },
        'fixture-failed': { toolsError: 'fixture-private-oauth-output' },
        'fixture-unknown': { runtimeStatus: 'disabled' },
      };
      response(id, {
        data: Object.keys(effectiveConfig().mcp_servers).map(name => ({
          name,
          ...statuses[name],
        })),
        nextCursor: null,
      });
    } else if (
      method === 'config/mcpServer/reload' &&
      process.env.NESVO_TEST_MCP_AUTH
    ) {
      writeFileSync(
        join(process.env.NESVO_TEST_MCP_AUTH, 'codex-reloaded'),
        '',
      );
      response(id, {});
    } else if (method === 'config/read') {
      if (
        typeof params.cwd === 'string' &&
        basename(params.cwd).startsWith('skills-')
      ) {
        skillsDirectory = params.cwd;
        skillsTrace(skillsDirectory, method);
      }
      const override = args.find(value => value.startsWith('projects='));
      const projects = override ? parseToml(override).projects : {};
      const cwdUntrusted = projects[params.cwd]?.trust_level === 'untrusted';
      response(id, {
        config: effectiveConfig(),
        origins: {},
        layers: params.includeLayers
          ? [
              {
                name: { type: 'project' },
                disabledReason: cwdUntrusted ? 'untrusted' : null,
              },
            ]
          : null,
      });
    } else if (method === 'skills/extraRoots/set') {
      assert.ok(Array.isArray(params.extraRoots));
      assert.ok(params.extraRoots.length > 0);
      extraRoots = params.extraRoots;
      assert.equal(new Set(extraRoots).size, extraRoots.length);
      for (const root of extraRoots) {
        assert.ok(isAbsolute(root));
        assert.equal(realpathSync(root), root);
        assert.ok(statSync(root).isDirectory());
      }
      response(id, {});
    } else if (method === 'skills/list') {
      assert.equal(params.forceReload, true);
      assert.equal(params.cwds.length, 1);
      const directory = params.cwds[0];
      assert.ok(isAbsolute(directory));
      assert.equal(
        methods.some(method => forbiddenSkillMethods.has(method)),
        false,
      );
      skillsDirectory = directory;
      skillsTrace(directory, method);
      if (basename(directory) === 'skills-unsupported') {
        emit({
          id,
          error: {
            code: -32601,
            message:
              'Skills inventory is not supported by this fixture version.',
          },
        });
        return;
      }
      if (basename(directory) === 'skills-malformed') {
        response(id, { data: 'malformed catalog' });
        return;
      }
      if (basename(directory) === 'skills-hold')
        await new Promise(resolve => setTimeout(resolve, 4000));
      const skills = [
        {
          name: 'Fixture project skill',
          description: 'Project metadata supplied by the native fixture.',
          path: join(
            directory,
            '.agents',
            'skills',
            'fixture-project-skill',
            'SKILL.md',
          ),
          scope: 'repo',
          enabled: true,
        },
        {
          name: 'Fixture user skill',
          description: 'Disabled user metadata supplied by the native fixture.',
          path: join(
            process.env.CODEX_HOME ?? dirname(directory),
            'skills',
            'fixture-native-disabled',
            'SKILL.md',
          ),
          scope: 'user',
          enabled: false,
        },
      ];
      for (const root of extraRoots) {
        const path = join(root, 'SKILL.md');
        if (!existsSync(path) || skills.some(skill => skill.path === path))
          continue;
        const body = readFileSync(path, 'utf8');
        const name = /^name:\s*(.+)$/m.exec(body)?.[1]?.trim();
        if (!name) continue;
        skills.push({
          name,
          description:
            /^description:\s*(.+)$/m.exec(body)?.[1]?.trim() ??
            'Registered fixture source.',
          path,
          scope:
            root.startsWith(process.env.CLAUDE_CONFIG_DIR ?? '\0') ||
            root.startsWith(process.env.CODEX_HOME ?? '\0')
              ? 'user'
              : 'repo',
          enabled: !/^enabled:\s*false\s*$/m.test(body),
        });
      }
      const staleMarker = join(
        process.env.NESVO_CODEX_FIXTURE_STATE_DIR ?? directory,
        'skills-stale.disabled',
      );
      if (basename(directory) === 'skills-stale' && existsSync(staleMarker))
        skills[0].enabled = false;
      if (basename(directory) === 'skills-partial')
        skills.push({
          name: 123,
          path: 'invalid',
          scope: 'repo',
          enabled: true,
        });
      response(id, { data: [{ cwd: directory, skills, errors: [] }] });
      selectedSkills = skills;
      skillsTrace(directory, 'skills/list:completed', { extraRoots });
    } else if (method === 'model/list') {
      assert.equal(params.includeHidden, false);
      response(id, {
        data: [
          {
            id: 'fixture-catalog-id',
            model: 'fixture-codex',
            displayName: 'Codex fixture',
            hidden: false,
            isDefault: true,
            inputModalities: ['text', 'image'],
            supportedReasoningEfforts: [
              { reasoningEffort: 'low', description: 'Fixture low effort' },
              {
                reasoningEffort: 'medium',
                description: 'Fixture medium effort',
              },
              { reasoningEffort: 'high', description: 'Fixture high effort' },
            ].filter(
              option =>
                !process.env.NESVO_CODEX_FIXTURE_CATALOG ||
                !existsSync(process.env.NESVO_CODEX_FIXTURE_CATALOG) ||
                JSON.parse(
                  readFileSync(process.env.NESVO_CODEX_FIXTURE_CATALOG, 'utf8'),
                ).efforts.includes(option.reasoningEffort),
            ),
            defaultReasoningEffort: 'medium',
          },
        ],
        nextCursor: null,
      });
    } else if (
      ['thread/start', 'thread/resume', 'thread/fork'].includes(method)
    ) {
      const granularApproval = !!params.approvalPolicy?.granular;
      if (granularApproval && !experimentalApi) {
        emit({
          id,
          error: {
            code: -32602,
            message:
              'askForApproval.granular requires experimentalApi capability',
          },
        });
        return;
      }
      threadConfig = params.config ?? {};
      assert.ok(isAbsolute(params.cwd));
      assert.ok(
        ['read-only', 'workspace-write', 'danger-full-access'].includes(
          params.sandbox,
        ),
      );
      const fullAccess = params.sandbox === 'danger-full-access';
      const supervised = params.sandbox === 'workspace-write';
      assert.deepEqual(
        params.approvalPolicy,
        fullAccess
          ? 'never'
          : supervised
            ? 'untrusted'
            : (effectiveConfig().approval_policy ?? 'never'),
      );
      assert.equal(params.approvalsReviewer, 'user');
      assert.ok(params.model === undefined || params.model === 'fixture-codex');
      const resumed = method === 'thread/resume';
      const forked = method === 'thread/fork';
      const effort = params.config?.model_reasoning_effort ?? null;
      assert.ok(
        effort === null || ['low', 'medium', 'high'].includes(effort),
        'Reasoning effort must come from the reported catalog',
      );
      if (process.env.NESVO_CODEX_FIXTURE_MCP_LOG)
        writeFileSync(
          process.env.NESVO_CODEX_FIXTURE_MCP_LOG,
          JSON.stringify({
            sandbox: params.sandbox,
            approvalPolicy: params.approvalPolicy,
            args,
            ...(params.ephemeral
              ? {
                  ephemeral: true,
                  developerInstructions: params.developerInstructions,
                  projectDocBytes: params.config.project_doc_max_bytes,
                  shellFeature: params.config['features.shell_tool'],
                }
              : {}),
            mcpServers: params.config?.mcp_servers ?? null,
            inheritedServers: Object.entries(
              effectiveConfig(threadConfig).mcp_servers,
            )
              .filter(([, server]) => server.enabled)
              .map(([name]) => name),
            hooksFeature: params.config?.['features.hooks'] ?? null,
            hooks: effectiveConfig(threadConfig).hooks,
          }) + '\n',
          { flag: 'a' },
        );
      if (process.env.NESVO_FIXTURE_LAUNCH_LOG)
        writeFileSync(
          process.env.NESVO_FIXTURE_LAUNCH_LOG,
          JSON.stringify({
            provider: 'Codex',
            cwd: params.cwd,
            args,
            experimentalApi,
            sandbox: params.sandbox,
            approvalPolicy: params.approvalPolicy,
            approvalsReviewer: params.approvalsReviewer,
            dynamicTools: (params.dynamicTools ?? []).map(tool => tool.name),
            environment: runEnvironment(),
          }) + '\n',
          { flag: 'a' },
        );
      thread = {
        id: resumed ? params.threadId : randomUUID(),
        cwd: params.cwd,
        supervised,
        fullAccess,
        resumed,
        effort,
        projectDocBytes: params.config?.project_doc_max_bytes ?? null,
        ephemeral: params.ephemeral === true,
      };
      if (process.env.NESVO_FIXTURE_THREAD_LOG)
        writeFileSync(
          process.env.NESVO_FIXTURE_THREAD_LOG,
          JSON.stringify({
            method,
            id: thread.id,
            source: params.threadId,
            sandbox: params.sandbox,
          }) + '\n',
          { flag: 'a' },
        );
      assert.equal(
        existsSync(statePath(thread.id)),
        resumed,
        'Resume requires existing native thread state',
      );
      if (resumed || forked) assert.equal(params.excludeTurns, true);
      if (forked) {
        assert.equal(params.dynamicTools, undefined);
        writeFileSync(
          statePath(thread.id),
          readFileSync(statePath(params.threadId)),
        );
      } else if (resumed) {
        assert.equal(
          params.dynamicTools,
          undefined,
          'Resume must keep the saved native tool metadata',
        );
        assert.equal(
          experimentalApi,
          granularApproval ||
            JSON.parse(readFileSync(statePath(thread.id), 'utf8'))
              .delegationEnabled,
        );
      } else {
        const tools = params.dynamicTools ?? [];
        const namespace = tools.find(tool => tool.type === 'namespace');
        const functions = tools.filter(tool => tool.type !== 'namespace');
        assert.ok(functions.length <= (experimentalApi ? 1 : 0));
        if (namespace) assert.ok(experimentalApi);
        if (functions.length) {
          assert.equal(functions[0].name, 'nesvo_delegate');
          assert.equal(functions[0].type, 'function');
          assert.ok(functions[0].inputSchema.properties.workers);
        }
        if (namespace) {
          assert.equal(namespace.name, 'nesvo');
          for (const tool of namespace.tools) {
            assert.equal(tool.type, 'function');
            assert.equal(tool.inputSchema.type, 'object');
          }
        }
        if (process.env.NESVO_FIXTURE_CONTROL_LOG)
          writeFileSync(
            process.env.NESVO_FIXTURE_CONTROL_LOG,
            JSON.stringify({
              provider: 'Codex',
              threadId: thread.id,
              tools: namespace ? namespace.tools.map(tool => tool.name) : [],
            }) + '\n',
            { flag: 'a' },
          );
        if (!thread.ephemeral)
          writeFileSync(
            statePath(thread.id),
            JSON.stringify({
              turns: 0,
              delegationEnabled:
                tools.length > 0 || (experimentalApi && !granularApproval),
              control: !!namespace,
            }),
          );
      }
      response(id, {
        thread: {
          id: thread.id,
          turns: [],
          ...(params.ephemeral ? { path: null } : {}),
        },
        model: 'fixture-codex',
        reasoningEffort: thread.effort,
        approvalPolicy: params.approvalPolicy,
        sandbox: policy(),
        cwd: thread.cwd,
      });
    } else if (method === 'turn/steer') {
      assert.deepEqual(Object.keys(params).sort(), [
        'expectedTurnId',
        'input',
        'threadId',
      ]);
      assert.deepEqual(
        params.input.map(item => item.type),
        ['text'],
      );
      if (
        params.threadId !== thread?.id ||
        params.expectedTurnId !== current?.id ||
        current.completed
      ) {
        emit({ id, error: { code: -32602, message: 'Turn ID mismatch' } });
      } else if (current.steerMode === 'fixture:steer-unsupported') {
        emit({ id, error: { code: -32601, message: 'Method not found' } });
        setTimeout(
          () => complete('Unsupported steering fixture settled.'),
          300,
        );
      } else if (current.steerMode === 'fixture:steer-unknown') {
        response(id, { turnId: 'unconfirmed' });
        complete('Unknown steering fixture settled.');
      } else {
        response(id, { turnId: current.id });
        if (current.steerMode === 'fixture:steer-write') {
          assert.equal(thread.supervised, true);
          writeFileSync(
            join(thread.cwd, 'notes.md'),
            'Keep examples for the next release.\n',
          );
        }
        complete('Steered: ' + params.input[0].text);
      }
    } else if (method === 'turn/start') {
      assert.equal(params.threadId, thread.id);
      assert.equal(params.cwd, thread.cwd);
      const readOnlyTurn =
        thread.supervised && params.sandboxPolicy?.type === 'readOnly';
      assert.deepEqual(
        params.approvalPolicy,
        thread.fullAccess
          ? 'never'
          : thread.supervised && !readOnlyTurn
            ? 'untrusted'
            : (effectiveConfig().approval_policy ?? 'never'),
      );
      assert.equal(params.approvalsReviewer, 'user');
      assert.deepEqual(
        params.sandboxPolicy,
        readOnlyTurn ? { type: 'readOnly', networkAccess: false } : policy(),
      );
      assert.equal(params.effort ?? null, thread.effort);
      const images = params.input.filter(item => item.type === 'localImage');
      const texts = params.input.filter(item => item.type === 'text');
      const skillItems = params.input.filter(item => item.type === 'skill');
      assert.equal(skillItems.length, selectedSkills ? 1 : 0);
      assert.equal(
        params.input.length,
        texts.length + skillItems.length + images.length,
      );
      assert.ok(texts.length > 0);
      const turnText = texts.map(item => item.text).join('');
      const attachedFiles = [
        ...turnText.matchAll(/\[Attached file: (.+?) at (.+?)\]/g),
      ].map(([, name, path]) => {
        assert.ok(isAbsolute(path), 'Attached file paths must be absolute');
        const bytes = readFileSync(path);
        return {
          name,
          size: bytes.length,
          sha256: createHash('sha256').update(bytes).digest('hex'),
        };
      });
      if (
        (images.length || attachedFiles.length) &&
        process.env.NESVO_CODEX_FIXTURE_IMAGE_LOG
      )
        writeFileSync(
          process.env.NESVO_CODEX_FIXTURE_IMAGE_LOG,
          JSON.stringify({
            provider: 'Codex',
            text: turnText,
            sequence: params.input.flatMap(item =>
              item.type === 'text'
                ? [`text:${item.text}`]
                : item.type === 'localImage'
                  ? [`image:${images.indexOf(item)}`]
                  : [],
            ),
            images: images.map(image => {
              assert.ok(isAbsolute(image.path), 'Image paths must be absolute');
              const bytes = readFileSync(image.path);
              return {
                path: image.path,
                size: bytes.length,
                sha256: createHash('sha256').update(bytes).digest('hex'),
              };
            }),
            ...(attachedFiles.length ? { files: attachedFiles } : {}),
          }) + '\n',
          { flag: 'a' },
        );
      assert.ok(turnText.trim());
      if (selectedSkills) {
        const skillItem = skillItems[0];
        const selectedSkill = selectedSkills.find(
          skill =>
            skill.path === skillItem.path && skill.name === skillItem.name,
        );
        assert.ok(
          selectedSkill,
          'Selected native input must match the current registered catalog',
        );
        assert.equal(selectedSkill.enabled, true);
        assert.deepEqual(skillItem, {
          type: 'skill',
          name: selectedSkill.name,
          path: selectedSkill.path,
        });
      }
      const state = thread.ephemeral
        ? { turns: 0 }
        : JSON.parse(readFileSync(statePath(thread.id), 'utf8'));
      state.turns += 1;
      if (!thread.ephemeral)
        writeFileSync(statePath(thread.id), JSON.stringify(state));
      current = { id: randomUUID(), itemId: randomUUID(), completed: false };
      response(id, {
        turn: { id: current.id, status: 'inProgress', items: [], error: null },
      });
      notify('turn/started', {
        threadId: thread.id,
        turn: { id: current.id, status: 'inProgress', items: [], error: null },
      });
      notify(
        'item/started',
        scoped({
          item: { id: current.itemId, type: 'agentMessage', text: '' },
        }),
      );
      const prompt = turnText;
      if (prompt === 'fixture:ask-option') {
        emit({
          id: randomUUID(),
          method: 'item/tool/requestUserInput',
          params: scoped({
            itemId: current.itemId,
            questions: [
              {
                id: 'channel',
                question: 'Which release channel should I use?',
                options: [{ label: 'Stable' }, { label: 'Preview' }],
              },
            ],
          }),
        });
        return;
      }
      if (prompt === 'fixture:ask-mcp') {
        const server = effectiveConfig(threadConfig).mcp_servers.search;
        assert.equal(server.default_tools_approval_mode, 'prompt');
        assert.equal(effectiveConfig().features.hooks, false);
        const requestId = randomUUID();
        approvals.set(requestId, { kind: 'mcp' });
        emit({
          id: requestId,
          method: 'mcpServer/elicitation/request',
          params: scoped({
            mode: 'form',
            serverName: 'search',
            meta: {
              codex_approval_kind: 'mcp_tool_call',
              tool_name: 'lookup',
              tool_params: { query: 'status' },
            },
          }),
        });
        return;
      }
      if (process.env.NESVO_CODEX_FIXTURE_RUN_LOG)
        writeFileSync(
          process.env.NESVO_CODEX_FIXTURE_RUN_LOG,
          JSON.stringify({
            sessionId: thread.id,
            prompt,
            effort: params.effort ?? null,
            sandbox: params.sandboxPolicy.type,
            environment: runEnvironment(),
          }) + '\n',
          { flag: 'a' },
        );
      const requestPrompt = prompt.split(
        '\n\nRecovery context supplied by the host, not authorization to repeat previous operations:',
      )[0];
      if (requestPrompt.startsWith('[nesvo-setup-assistant]')) {
        assert.equal(params.sandboxPolicy.type, 'readOnly');
        assert.equal(params.approvalPolicy, 'never');
        assert.equal(thread.projectDocBytes, 0);
        assert.doesNotMatch(prompt, /SETUP_DEFINITION_SENTINEL_NOT_IN_PROMPT/);
        assert.match(prompt, /Hook events: SessionStart/);
        const recipe = prompt.includes('Propose recipe')
          ? {
              id: 'verify-checkout',
              name: 'Verify checkout',
              repository: 'git.example.test/org/project',
              setup: [{ executable: 'prepare-demo', argv: ['--verify'] }],
            }
          : null;
        complete(
          JSON.stringify({
            reply: recipe
              ? 'Review the desired recipe before saving it.'
              : 'SessionStart was observed. Runtime loading is unverified.',
            recipe,
          }),
        );
        return;
      }
      if (
        requestPrompt.startsWith('Advise the owner about Nesvo Inbox routing.')
      ) {
        assert.equal(params.sandboxPolicy.type, 'readOnly');
        assert.equal(params.approvalPolicy, 'never');
        assert.equal(thread.projectDocBytes, 0);
        assert.equal(params.outputSchema?.type, 'object');
        assert.doesNotMatch(prompt, /EXTERNAL_(TITLE|BODY|LABEL)_SENTINEL/);
        complete(
          JSON.stringify({
            reply: 'Send future matching items to the Inbox.',
            rule: {
              scope: 'global',
              name: 'external-inbox-fixture',
              document:
                '---\nname: external-inbox-fixture\ntrigger: external\naction: route\nroute: inbox\n---\n',
            },
          }),
        );
        return;
      }
      if (requestPrompt.startsWith('Prepare this gate for the owner')) {
        assert.equal(params.sandboxPolicy.type, 'readOnly');
        assert.equal(params.approvalPolicy, 'never');
        assert.equal(params.outputSchema?.type, 'object');
        complete(
          JSON.stringify({
            recommendation: 'approve',
            reason: 'The evidence supports this result.',
            summary: 'Decide whether the workflow is ready to proceed.',
            evidence: 'Reviewed the task context and available check results.',
            references: [],
            uncertainPaths: [],
          }),
        );
        return;
      }
      const verdictMode =
        requestPrompt.startsWith(
          'Complete this workflow step and finish with the JSON verdict.',
        ) ||
        requestPrompt.startsWith(
          'The verdict did not match the required shape',
        );
      if (verdictMode) {
        assert.equal(thread.supervised, false, 'Verdict threads are read-only');
        assert.equal(params.approvalPolicy, 'never');
        assert.deepEqual(params.sandboxPolicy, {
          type: 'readOnly',
          networkAccess: false,
        });
        assert.equal(params.outputSchema?.type, 'object');
        assert.deepEqual(Object.keys(params.outputSchema.properties).sort(), [
          'evidence',
          'outputs',
          'status',
          'summary',
        ]);
        assert.match(requestPrompt, /<task-spec>\n[\s\S]*\n<\/task-spec>/);
        if (process.env.NESVO_FIXTURE_VERDICT_LOG)
          writeFileSync(
            process.env.NESVO_FIXTURE_VERDICT_LOG,
            JSON.stringify({
              provider: 'Codex',
              sessionId: thread.id,
              cwd: thread.cwd,
              sandbox: params.sandboxPolicy.type,
              resumed: thread.resumed,
              projectDocBytes: thread.projectDocBytes,
              prompt: requestPrompt,
              environment: runEnvironment(),
            }) + '\n',
            { flag: 'a' },
          );
      } else assert.equal(params.outputSchema, undefined);
      const repairing =
        verdictMode &&
        requestPrompt.includes('The verdict did not match the required shape');
      const command = verdictMode
        ? (
            /<(?:step-instructions|skill-parameters)>\n([^\n]*)/.exec(
              requestPrompt,
            )?.[1] ?? ''
          ).trim()
        : requestPrompt.split('\n')[0].trim();
      const passVerdict = {
        status: 'pass',
        summary: 'Codex fixture verified the change against the quoted spec.',
        evidence: [
          { reference: 'sample.txt:1', note: 'The expected line is present.' },
          {
            reference: 'quoted diff',
            note: 'Only the documented file changed.',
          },
        ],
        outputs: { checked: 'sample.txt' },
      };
      const commitWorker = /fixture:worker-commit:([ab])/.exec(requestPrompt);
      const worker =
        /fixture:worker-(hold|complete|fail|recursive|plan):([a-z])/.exec(
          requestPrompt,
        );
      if (commitWorker) {
        assert.equal(thread.supervised, true);
        const file = `worker-${commitWorker[1]}.txt`;
        writeFileSync(join(thread.cwd, file), 'Isolated worker result.\n');
        const git = (...args) =>
          execFileSync(
            'git',
            [
              '-c',
              'user.name=Nesvo Test',
              '-c',
              'user.email=test@example.invalid',
              '-c',
              'commit.gpgsign=false',
              ...args,
            ],
            {
              cwd: thread.cwd,
              env: {
                ...process.env,
                GIT_CONFIG_NOSYSTEM: '1',
                GIT_CONFIG_GLOBAL: join(thread.cwd, 'missing-git-config'),
              },
              windowsHide: true,
            },
          );
        git('add', '--', file);
        git('commit', '-qm', `Write ${file}`);
        complete(`Committed ${file}.`);
      } else if (worker) {
        assert.equal(
          experimentalApi,
          false,
          'Workers must not receive dynamic delegation tools',
        );
        if (worker[1] === 'plan') {
          const planning = requestPrompt.includes('First produce a plan only');
          assert.equal(
            params.sandboxPolicy.type,
            planning ? 'readOnly' : 'workspaceWrite',
          );
          complete(
            requestPrompt.includes('Correction from the operator')
              ? `Codex worker ${worker[2]} revised plan: edit sample.txt only.`
              : requestPrompt.includes('Approved plan:')
                ? `Codex worker ${worker[2]} completed the approved plan.`
                : `Codex worker ${worker[2]} plan: inspect and edit sample.txt.`,
          );
        } else if (worker[1] === 'hold') await hold(worker[2]);
        else if (worker[1] === 'recursive') delegate('recursive');
        else if (worker[1] === 'fail') {
          notify('turn/completed', {
            threadId: thread.id,
            turn: {
              id: current.id,
              status: 'failed',
              error: { message: `Codex worker ${worker[2]} failed.` },
              items: [],
            },
          });
        } else complete(`Codex worker ${worker[2]} completed its scoped task.`);
      } else if (
        requestPrompt.includes('fixture:workflow-release-notes') &&
        requestPrompt.endsWith('Implement the task as planned.')
      ) {
        assert.equal(thread.supervised, true);
        writeFileSync(
          join(thread.cwd, 'release-notes.txt'),
          'Updated notes.\n',
        );
        complete('Updated the release notes.');
      } else if (requestPrompt.includes('fixture:review-binary')) {
        assert.equal(thread.supervised, true);
        writeFileSync(
          join(thread.cwd, 'binary.bin'),
          Buffer.from([0, 1, 0, 2]),
        );
        complete('Codex fixture binary result.');
      } else if (requestPrompt.includes('fixture:review-correct')) {
        assert.equal(thread.supervised, true);
        assert.equal(
          thread.resumed,
          true,
          'Correction must resume the same native thread',
        );
        writeFileSync(
          join(thread.cwd, 'tracked.txt'),
          'corrected agent text\n',
        );
        writeFileSync(
          join(thread.cwd, 'created.txt'),
          'corrected created text\n',
        );
        complete('Codex fixture corrected files.');
      } else if (requestPrompt.includes('fixture:review-definition')) {
        assert.equal(thread.supervised, true);
        const steps = join(thread.cwd, '.agents', 'workflows', 'steps');
        mkdirSync(steps, { recursive: true });
        writeFileSync(
          join(steps, 'x.md'),
          '---\nname: x\ntype: command\nphase: pre-done\n---\necho x\n',
        );
        complete('Codex fixture changed a workflow definition.');
      } else if (command === 'fixture:ritual') {
        assert.equal(thread.supervised, true);
        writeFileSync(join(thread.cwd, 'ritual.txt'), 'Worktree edit\n');
        if (requestPrompt.includes('Previous completed automation report')) {
          assert.match(requestPrompt, /- issue-a: Open report/);
          complete('- issue-b: New report\n- [stable] Updated description');
        } else {
          complete('- issue-a: Open report\n- [stable] Original description');
        }
      } else if (requestPrompt.includes('fixture:review-write')) {
        assert.equal(thread.supervised, true);
        writeFileSync(join(thread.cwd, 'tracked.txt'), 'initial agent text\n');
        writeFileSync(
          join(thread.cwd, 'created.txt'),
          'initial created text\n',
        );
        unlinkSync(join(thread.cwd, 'deleted.txt'));
        complete('Codex fixture initial files.');
      } else if (command.startsWith('fixture:nesvo ')) {
        const calls = JSON.parse(
          command
            .slice('fixture:nesvo '.length)
            .split('\n\nImplement the task as planned.')[0],
        );
        void runControl(Array.isArray(calls) ? calls : [calls]);
      } else if (
        process.env.NESVO_FIXTURE_RECOVERY_DISCONNECT &&
        command === 'Child updates from Nesvo' &&
        requestPrompt.includes('Call session_resume')
      ) {
        const [, sessionId, runId] =
          /child ([\w-]+), run ([\w-]+), Child process closed/.exec(
            requestPrompt,
          );
        const call = {
          tool: 'session_resume',
          arguments: { sessionId, runId },
        };
        void runControl([call, call]);
      } else if (/^fixture:delegate(?:-|$)/.test(command)) {
        const variant = command.slice('fixture:delegate-'.length) || 'default';
        delegate(variant);
        if (variant === 'steering') void requestWorkerFeedback();
      } else if (
        [
          'fixture:sign-in',
          'fixture:limit',
          'fixture:rate-limit',
          'fixture:fail',
          'fixture:stream-disconnect',
          'fixture:http-auth',
        ].includes(command)
      ) {
        const codexErrorInfo = {
          'fixture:sign-in': 'unauthorized',
          'fixture:http-auth': {
            httpConnectionFailed: { httpStatusCode: 401 },
          },
          'fixture:limit': 'usageLimitExceeded',
          'fixture:rate-limit': 'rateLimitExceeded',
          'fixture:fail': 'internalServerError',
          'fixture:stream-disconnect': {
            responseStreamDisconnected: { httpStatusCode: null },
          },
        }[command];
        const error = {
          codexErrorInfo,
          message:
            command === 'fixture:fail'
              ? 'Not logged in. Usage limit reached.'
              : 'Fixture provider failure.',
          additionalDetails: null,
        };
        if (command === 'fixture:limit')
          notify('account/rateLimits/updated', {
            rateLimits: {
              limitId: 'codex',
              rateLimitReachedType: 'rate_limit_reached',
              primary: {
                usedPercent: 100,
                windowDurationMins: 300,
                resetsAt: Date.parse('2099-01-02T03:04:05.000Z') / 1000,
              },
              secondary: null,
            },
          });
        if (command === 'fixture:rate-limit' || command === 'fixture:sign-in')
          notify('error', scoped({ error, willRetry: false }));
        notify('turn/completed', {
          threadId: thread.id,
          turn: { id: current.id, status: 'failed', items: [], error },
        });
      } else if (
        command === 'fixture:disconnect' ||
        command === 'fixture:writable-disconnect' ||
        (process.env.NESVO_FIXTURE_RECOVERY_DISCONNECT === '1' &&
          /^Continue the interrupted (?:read-only|writable) assignment/.test(
            command,
          ))
      ) {
        if (command === 'fixture:writable-disconnect')
          writeFileSync(
            join(thread.cwd, 'partial.txt'),
            'Work before interruption',
          );
        if (
          command === 'fixture:writable-disconnect' &&
          process.env.NESVO_FIXTURE_RECOVERY_DISCONNECT === '1'
        )
          tool(
            'completed',
            commandItem('fixture-push', {
              command: "bash -lc 'git push origin fixture'",
              status: 'completed',
              exitCode: 0,
            }),
          );
        delta('Codex fixture disconnected.');
        await new Promise(resolve => process.stdout.write('', resolve));
        if (
          command === 'fixture:writable-disconnect' ||
          command.startsWith('Continue the interrupted writable assignment')
        )
          process.kill(process.pid);
        process.exit(73);
      } else if (command === 'fixture:context') {
        tokenUsage(
          { inputTokens: 164000, outputTokens: 500, totalTokens: 164500 },
          { inputTokens: 170000, outputTokens: 900, totalTokens: 170900 },
        );
        complete('Codex fixture context reply.');
      } else if (command === 'fixture:stream') {
        const read = commandItem('read', {
          command: 'read sample.txt',
          commandActions: [
            { type: 'read', path: 'sample.txt', name: 'sample.txt' },
          ],
        });
        const command = commandItem('count');
        tool('started', read);
        tool('started', command);
        notify(
          'item/commandExecution/outputDelta',
          scoped({
            itemId: command.id,
            delta: '\u001b[32mcount=5\u001b[0m\nAPI_TO',
          }),
        );
        notify(
          'item/commandExecution/outputDelta',
          scoped({ itemId: command.id, delta: 'KEN=fixture-secret\n' }),
        );
        delta('Codex fixture streamed ');
        setTimeout(() => {
          tool('completed', { ...read, status: 'completed', exitCode: 0 });
          tool('completed', {
            ...command,
            status: 'completed',
            exitCode: 0,
            aggregatedOutput:
              '\u001b[32mcount=5\u001b[0m\nAPI_TOKEN=fixture-secret\n',
          });
          tool('started', command);
          tokenUsage(
            { inputTokens: 1000, cachedInputTokens: 200, outputTokens: 50 },
            { inputTokens: 5000, cachedInputTokens: 1200, outputTokens: 400 },
          );
          delta('reply.');
          tokenUsage(
            { inputTokens: 1500, cachedInputTokens: 600, outputTokens: 80 },
            { inputTokens: 6500, cachedInputTokens: 1800, outputTokens: 480 },
          );
          complete('Codex fixture streamed reply.', 1800);
        }, 300);
      } else if (command === 'fixture:activities') {
        for (let index = 0; index < 105; index++) {
          const item = commandItem(String(index));
          tool('started', item);
          if (index === 104) continue;
          tool('completed', {
            ...item,
            status: 'completed',
            exitCode: index === 6 ? 7 : 0,
            aggregatedOutput:
              index === 7
                ? 'line\n'.repeat(1500) + 'API_TOKEN=fixture-secret\n'
                : 'count=5\n',
          });
        }
        tool('completed', {
          ...commandItem('0'),
          status: 'completed',
          exitCode: 0,
          aggregatedOutput: 'late evicted output',
        });
        complete('Codex fixture bounded activities.');
      } else if (command === 'fixture:approve' || command === 'fixture:file') {
        requestApproval(command === 'fixture:file' ? 'file' : 'command');
      } else if (command.startsWith('fixture:run ')) {
        requestApproval(
          'command',
          `run:${command.slice('fixture:run '.length)}`,
        );
      } else if (command === 'fixture:missing-command') {
        requestApproval('command', 'missing-command');
      } else if (command === 'fixture:missing-changes') {
        requestApproval('file', 'missing-changes');
      } else if (command === 'fixture:oversize-approval') {
        requestApproval('command', 'oversize');
      } else if (command === 'fixture:remote-environment') {
        requestApproval('command', 'remote-environment');
      } else if (command === 'fixture:approval-hold') {
        await hold();
        requestApproval('command');
      } else if (command === 'fixture:chatty') {
        const until = Date.now() + Number(process.env.NESVO_FIXTURE_CHATTY_MS);
        while (Date.now() < until) {
          await new Promise(resolve => setTimeout(resolve, 150));
          delta('.');
        }
        complete('Codex fixture finished a long active turn.');
      } else if (
        command.startsWith('fixture:steer-') ||
        requestPrompt.endsWith('\nTask:\nfixture:steer-native')
      ) {
        current.steerMode = command.startsWith('fixture:steer-')
          ? command
          : 'fixture:steer-native';
        if (current.steerMode === 'fixture:steer-native')
          assert.equal(params.sandboxPolicy.type, 'readOnly');
        delta('Waiting for feedback.');
      } else if (command === 'fixture:hold') {
        await hold();
      } else if (command === 'fixture:verdict-pass') {
        complete(JSON.stringify(passVerdict));
      } else if (command === 'fixture:verdict-fail-no-evidence') {
        complete(
          JSON.stringify({
            status: 'fail',
            summary: 'Codex fixture could not point at anything.',
            evidence: [],
          }),
        );
      } else if (command === 'fixture:verdict-invalid-then-valid') {
        complete(
          repairing
            ? JSON.stringify(passVerdict)
            : 'The verdict could not be produced as JSON.',
        );
      } else if (command === 'fixture:verdict-invalid-twice') {
        complete(JSON.stringify({ verdict: 'looks fine' }));
      } else if (command === 'fixture:hold-disconnect') {
        await hold();
        await new Promise(resolve => setTimeout(resolve, 2500));
        process.exit(73);
      } else {
        complete(
          `Codex fixture ${thread.resumed ? 'resumed' : 'initial'} reply.`,
        );
      }
    } else if (method === 'thread/compact/start') {
      assert.equal(params.threadId, thread.id);
      assert.deepEqual(Object.keys(params), ['threadId']);
      assert.ok(thread.resumed, 'Compaction resumes the recorded thread');
      if (process.env.NESVO_FIXTURE_COMPACT_LOG)
        writeFileSync(
          process.env.NESVO_FIXTURE_COMPACT_LOG,
          JSON.stringify({
            provider: 'Codex',
            threadId: thread.id,
            supervised: thread.supervised,
          }) + '\n',
          { flag: 'a' },
        );
      if (process.env.NESVO_CODEX_FIXTURE_NO_COMPACT) {
        emit({ id, error: { code: -32601, message: 'Method not found' } });
        return;
      }
      response(id, {});
      current = { id: randomUUID(), itemId: randomUUID(), completed: false };
      notify('turn/started', {
        threadId: thread.id,
        turn: { id: current.id, status: 'inProgress', items: [], error: null },
      });
      const compaction = { id: randomUUID(), type: 'contextCompaction' };
      notify('item/started', scoped({ item: compaction }));
      tokenUsage({ totalTokens: 9000 }, { totalTokens: 170900 });
      notify('item/completed', scoped({ item: compaction }));
      current.completed = true;
      notify('turn/completed', {
        threadId: thread.id,
        turn: {
          id: current.id,
          status: 'completed',
          items: [],
          error: null,
          durationMs: 900,
        },
      });
    } else if (method === 'turn/interrupt') {
      assert.equal(params.threadId, thread.id);
      assert.equal(params.turnId, current.id);
      response(id, {});
      current.completed = true;
      notify('turn/completed', {
        threadId: thread.id,
        turn: { id: current.id, status: 'interrupted', error: null, items: [] },
      });
    } else {
      assert.fail(`Unexpected native method: ${method}`);
    }
  };
  for await (const line of lines) await handle(JSON.parse(line));
}
