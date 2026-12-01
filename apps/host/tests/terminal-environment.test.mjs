import assert from 'node:assert/strict';
import { chmod, mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const sources = fileURLToPath(new URL('../src/environment/', import.meta.url));
const bundle = mkdtempSync(join(tmpdir(), 'nesvo-env-bundle-'));
execFileSync(
  process.platform === 'win32' ? 'bun.exe' : 'bun',
  [
    'build',
    ...[
      'shell-syntax',
      'capture',
      'compose',
      'source',
      'executables',
      'references',
      'windows',
    ].map(
      name => join(sources, name + '.ts'),
    ),
    '--target=node',
    '--outdir',
    bundle,
  ],
  { stdio: ['ignore', 'ignore', 'inherit'], timeout: 120_000 },
);
const load = name => import(pathToFileURL(join(bundle, name + '.js')).href);
const {
  captureArguments,
  captureMarkers,
  parseCaptureOutput,
  parseEnvList,
  parseJsonEnvironment,
  shellKindOf,
} = await load('shell-syntax');
const {
  captureLoginShell,
  CAPTURE_NEUTRALIZERS,
  stopProfileAgent,
  runCaptureProcess,
  CAPTURE_TIMEOUT_MS,
  listShellCandidates,
  SLOW_CAPTURE_TIMEOUT_MS,
} = await load('capture');
const { childEnvironment, composeEnvironment, mergePath } =
  await load('compose');
const { encodeHandover, TerminalEnvironment } = await load('source');
const { executableCandidates, windowsExtensions } = await load('executables');
const {
  missingProgramHint,
  referencedVariables,
  restrictedReferences,
  withheldNotice,
} = await load('references');
process.on('exit', () => {
  try {
    execFileSync(process.platform === 'win32' ? 'cmd.exe' : 'rm', process.platform === 'win32' ? ['/d', '/c', 'rmdir', '/s', '/q', bundle] : ['-rf', bundle]);
  } catch {}
});

const markers = captureMarkers('0123456789abcdef');
const posixOnly = {
  timeout: 90_000,
  skip:
    process.platform === 'win32'
      ? 'Needs a POSIX shell and executable bit; Windows capture is covered by the registry tests.'
      : false,
};

const posixOutput = (variables, noise = '') =>
  noise +
  markers.start +
  Object.entries(variables)
    .map(([name, value]) => `${name}=${value}\0`)
    .join('') +
  markers.end +
  markers.limits +
  '10240 0022';

test('the POSIX parser ignores profile noise and keeps multi-line and special values', () => {
  const parsed = parseCaptureOutput(
    'zsh',
    posixOutput(
      {
        PATH: '/opt/tools/bin:/usr/bin',
        MULTI: 'first line\nsecond = line',
        SPECIAL: `quote ' " $HOME \\ ; | & * ?`,
        EMPTY: '',
      },
      'Welcome back!\n\u001b[32mprompt\u001b[0m\n',
    ),
    markers,
  );
  assert.deepEqual(parsed.variables, {
    PATH: '/opt/tools/bin:/usr/bin',
    MULTI: 'first line\nsecond = line',
    SPECIAL: `quote ' " $HOME \\ ; | & * ?`,
    EMPTY: '',
  });
  assert.equal(parsed.openFiles, 10240);
  assert.equal(parsed.umask, '0022');
});

test('the parser refuses output without both markers', () => {
  assert.equal(parseCaptureOutput('bash', 'noise only', markers), null);
  assert.equal(
    parseCaptureOutput('bash', markers.start + 'A=1\0', markers),
    null,
  );
});

test('the parser takes the last end marker when a value repeats it', () => {
  const output =
    markers.start + `TRICK=${markers.end}\0B=2\0` + markers.end + 'tail';
  assert.deepEqual(parseCaptureOutput('bash', output, markers).variables, {
    TRICK: markers.end,
    B: '2',
  });
});

test('line output from an env without -0 still parses', () => {
  assert.deepEqual(parseEnvList('A=1\nB=two=parts\n'), {
    A: '1',
    B: 'two=parts',
  });
});

test('nushell and PowerShell JSON parse, with lists joined by the PATH delimiter', () => {
  const nushell = parseCaptureOutput(
    'nushell',
    `noise${markers.start}${JSON.stringify({
      PATH: ['/a', '/b'],
      FOO: 'bar\nbaz',
      config: { nested: true },
      NUMBER: 3,
    })}${markers.end}`,
    markers,
  );
  assert.deepEqual(nushell.variables, {
    PATH: '/a:/b',
    FOO: 'bar\nbaz',
    NUMBER: '3',
  });
  assert.deepEqual(
    parseJsonEnvironment(
      JSON.stringify([
        { Name: 'Path', Value: 'C:\\a;C:\\b' },
        { Name: 'API', Value: 'x"y' },
      ]),
      ';',
    ),
    { Path: 'C:\\a;C:\\b', API: 'x"y' },
  );
});

test('shell kinds and capture arguments follow the shell syntax', () => {
  assert.equal(shellKindOf('/bin/zsh'), 'zsh');
  assert.equal(shellKindOf('/opt/homebrew/bin/fish'), 'fish');
  assert.equal(shellKindOf('/usr/local/bin/nu'), 'nushell');
  assert.equal(shellKindOf('C:\\Program Files\\PowerShell\\7\\pwsh.exe'), 'powershell');
  assert.equal(shellKindOf('/bin/dash'), 'sh');
  const zsh = captureArguments('zsh', markers, { loadProfile: true });
  assert.deepEqual(zsh.slice(0, 3), ['-i', '-l', '-c']);
  assert.match(zsh[3], /trap - DEBUG/);
  assert.match(zsh[3], /env -0/);
  assert.deepEqual(captureArguments('bash', markers, { loadProfile: false }).slice(0, 2), ['-l', '-c']);
  const fish = captureArguments('fish', markers, { loadProfile: true, folder: "/it's here" });
  assert.deepEqual(fish.slice(0, 3), ['-l', '-i', '-c']);
  assert.match(fish[3], /^cd '\/it'\\''s here'/);
  assert.match(fish[3], /\(ulimit -n\)/);
  const nu = captureArguments('nushell', markers, { loadProfile: true });
  assert.deepEqual(nu.slice(0, 2), ['-l', '-c']);
  assert.match(nu[2], /\$env \| to json/);
});

test('shell candidates follow setting, SHELL, account and the system default without duplicates', () => {
  assert.deepEqual(
    listShellCandidates({
      platform: 'darwin',
      configured: { shell: '/opt/homebrew/bin/fish', origin: 'setting' },
      environment: { SHELL: '/bin/bash' },
      account: '/bin/zsh',
    }),
    [
      { shell: '/opt/homebrew/bin/fish', origin: 'setting' },
      { shell: '/bin/bash', origin: 'shell-variable' },
      { shell: '/bin/zsh', origin: 'account' },
    ],
  );
  assert.deepEqual(
    listShellCandidates({
      platform: 'linux',
      configured: null,
      environment: {},
      account: '',
    }),
    [{ shell: '/bin/bash', origin: 'system-default' }],
  );
});

test('a timeout during system start is retried once with the longer limit', async t => {
  const directory = await realpath(await mkdtemp(join(tmpdir(), 'nesvo-env-unit-')));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const shell = join(directory, 'slow-shell');
  await writeFile(shell, '');
  const calls = [];
  const run = async (_command, _args, options) => {
    calls.push(options.timeoutMs);
    return { state: 'timed-out', stdout: '', code: null, durationMs: options.timeoutMs };
  };
  const starting = await captureLoginShell({
    platform: 'linux',
    candidates: [{ shell, origin: 'setting' }],
    start: { HOME: directory },
    loadProfile: true,
    allowSlowRetry: true,
    run,
    systemUptime: () => 30,
  });
  assert.deepEqual(calls, [CAPTURE_TIMEOUT_MS, SLOW_CAPTURE_TIMEOUT_MS]);
  assert.equal(starting.capture, null);
  assert.deepEqual(
    starting.attempts.map(attempt => attempt.state),
    ['timed-out', 'timed-out'],
  );
  calls.length = 0;
  await captureLoginShell({
    platform: 'linux',
    candidates: [{ shell, origin: 'setting' }],
    start: { HOME: directory },
    loadProfile: true,
    allowSlowRetry: true,
    run,
    systemUptime: () => 86_400,
  });
  assert.deepEqual(calls, [CAPTURE_TIMEOUT_MS]);
  calls.length = 0;
  const darwin = await captureLoginShell({
    platform: 'darwin',
    candidates: [{ shell, origin: 'setting' }],
    start: { HOME: directory },
    loadProfile: true,
    allowSlowRetry: false,
    run,
    readLaunchctlPath: async () => '/usr/bin:/bin:/opt/launchd/bin',
  });
  assert.deepEqual(calls, [CAPTURE_TIMEOUT_MS]);
  assert.equal(darwin.launchctlPath, '/usr/bin:/bin:/opt/launchd/bin');
  assert.equal(darwin.attempts.at(-1).step, 'launchd');
});

test('PATH merging keeps order, drops duplicates and relative entries', () => {
  const { entries, ignored } = mergePath(
    [
      { source: 'setting', directories: ['~/tools', '/opt/a'] },
      { source: 'login-shell', directories: ['/opt/a', 'relative/bin', '', '/usr/bin/'] },
      { source: 'inherited', directories: ['/usr/bin', '/bin'] },
    ],
    'linux',
    '/home/me',
  );
  assert.deepEqual(
    entries.map(entry => [entry.directory, entry.sources]),
    [
      ['/home/me/tools', ['setting']],
      ['/opt/a', ['setting', 'login-shell']],
      ['/usr/bin', ['login-shell', 'inherited']],
      ['/bin', ['inherited']],
    ],
  );
  assert.equal(ignored[0].directory, 'relative/bin');
  const windows = mergePath(
    [
      {
        source: 'login-shell',
        directories: ['C:\\Tools', 'c:\\tools\\', '"C:\\Quoted Dir"', 'D:\\', 'D:'],
      },
    ],
    'win32',
    'C:\\Users\\me',
  );
  assert.deepEqual(
    windows.entries.map(entry => entry.directory),
    ['C:\\Tools', 'C:\\Quoted Dir', 'D:\\'],
  );
  assert.deepEqual(
    mergePath([{ source: 'inherited', directories: ['/'] }], 'linux', '/home/me')
      .entries.map(entry => entry.directory),
    ['/'],
  );
});

const compose = overrides =>
  composeEnvironment({
    platform: 'linux',
    inherited: {
      PATH: '/usr/bin:/bin',
      HOME: '/home/me',
      NESVO_DATA_DIR: '/data',
      SHELL: '/bin/zsh',
    },
    captured: {
      PATH: '/opt/homebrew/bin:/usr/bin',
      FOO: 'bar',
      TERM_PROGRAM: 'iTerm.app',
      ITERM_SESSION_ID: 'w0',
      SHLVL: '2',
      _: '/usr/bin/env',
      NESVO_SECRET_FROM_SHELL: 'x',
      SSH_AUTH_SOCK: '/tmp/agent.sock',
      DISABLE_AUTO_UPDATE: 'true',
      GH_TOKEN: 'secret',
    },
    injected: { DISABLE_AUTO_UPDATE: 'true' },
    pathLayers: { setting: ['/owner/bin'], profile: [], fallback: [] },
    removals: [],
    additions: {},
    home: '/home/me',
    ...overrides,
  });

test('terminal variables, NESVO_* from the shell and capture switches are removed', () => {
  const { environment, removed } = compose();
  assert.equal(environment.FOO, 'bar');
  assert.equal(environment.SSH_AUTH_SOCK, '/tmp/agent.sock');
  assert.equal(environment.SHELL, '/bin/zsh');
  assert.equal(environment.GH_TOKEN, 'secret');
  for (const name of ['TERM_PROGRAM', 'ITERM_SESSION_ID', 'SHLVL', '_', 'NESVO_SECRET_FROM_SHELL', 'DISABLE_AUTO_UPDATE'])
    assert.equal(environment[name], undefined, name);
  assert.ok(removed.includes('TERM_PROGRAM'));
  assert.equal(environment.PATH, '/owner/bin:/opt/homebrew/bin:/usr/bin:/bin');
  assert.equal(environment.NESVO_DATA_DIR, '/data');
});

test('owner removals and additions win over the shell, and Nesvo child variables win last', () => {
  const { environment } = compose({
    removals: ['FOO', 'AWS_*'],
    additions: { FOO: 'owner', EXTRA: '1' },
    captured: { PATH: '/usr/bin', FOO: 'bar', AWS_PROFILE: 'p', AWS_REGION: 'r' },
  });
  assert.equal(environment.FOO, 'owner');
  assert.equal(environment.EXTRA, '1');
  assert.equal(environment.AWS_PROFILE, undefined);
  const child = childEnvironment(environment, 'linux', {
    set: { FOO: 'nesvo', NESVO_SESSION_ID: 's1' },
  }).environment;
  assert.equal(child.FOO, 'nesvo');
  assert.equal(child.NESVO_SESSION_ID, 's1');
  assert.equal(child.NESVO_DATA_DIR, undefined);
});

test('only a restricted child loses secret-named variables, and it lists them', () => {
  const { environment } = compose();
  const full = childEnvironment(environment, 'linux');
  assert.equal(full.environment.GH_TOKEN, 'secret');
  assert.deepEqual(full.withheld, []);
  const restricted = childEnvironment(environment, 'linux', {
    restricted: { needs: [] },
  });
  assert.equal(restricted.environment.GH_TOKEN, undefined);
  assert.deepEqual(restricted.withheld, ['GH_TOKEN']);
  const declared = childEnvironment(environment, 'linux', {
    restricted: { needs: ['GH_TOKEN'] },
  });
  assert.equal(declared.environment.GH_TOKEN, 'secret');
});

test('Windows keeps one spelling of PATH and of overridden names', () => {
  const { environment } = composeEnvironment({
    platform: 'win32',
    inherited: { Path: 'C:\\Windows', PATH: 'C:\\Dup', SystemRoot: 'C:\\Windows' },
    captured: null,
    injected: {},
    pathLayers: { setting: [], profile: [], fallback: [] },
    removals: [],
    additions: { systemroot: 'D:\\Win' },
    home: 'C:\\Users\\me',
  });
  const pathKeys = Object.keys(environment).filter(key => key.toUpperCase() === 'PATH');
  assert.deepEqual(pathKeys, ['Path']);
  assert.equal(environment.Path, 'C:\\Windows;C:\\Dup');
  assert.deepEqual(
    Object.keys(environment).filter(key => key.toUpperCase() === 'SYSTEMROOT'),
    ['systemroot'],
  );
});

test('PATHEXT decides Windows executable candidates', () => {
  assert.deepEqual(windowsExtensions('.EXE;.CMD;bogus;.PS1'), ['.exe', '.cmd', '.ps1']);
  assert.deepEqual(
    executableCandidates('gh', 'C:\\bin', 'win32', '.EXE;.CMD').map(path => path.slice(-6)),
    ['gh.exe', 'gh.cmd'],
  );
  assert.deepEqual(executableCandidates('gh.cmd', 'C:\\bin', 'win32', '.EXE;.CMD').length, 1);
  assert.deepEqual(executableCandidates('gh', '/bin', 'linux'), ['/bin/gh']);
});

test('a changed shell profile invalidates the cache by mtime and hash', posixOnly, async t => {
  const home = await realpath(await mkdtemp(join(tmpdir(), 'nesvo-env-unit-')));
  t.after(() => rm(home, { recursive: true, force: true }));
  const shell = join(home, 'fake-zsh');
  await writeFile(shell, '#!/bin/sh\n');
  await chmod(shell, 0o755);
  await writeFile(join(home, '.zshrc'), 'export FOO=one\n');
  let value = 'one';
  let calls = 0;
  const run = async (_command, args) => {
    calls += 1;
    const local = captureMarkers(/__NESVO_ENV_([0-9a-f]+)_START__/.exec(args.at(-1))[1]);
    return {
      state: 'exited',
      code: 0,
      durationMs: 3,
      stdout:
        local.start + `PATH=/usr/bin\0FOO=${value}\0` + local.end,
    };
  };
  const source = new TerminalEnvironment().reset(
    { HOME: home, PATH: '/usr/bin', SHELL: shell },
    'linux',
    { run },
  );
  await source.initialize();
  assert.equal(source.host().FOO, 'one');
  await source.ensureFresh();
  assert.equal(calls, 1);
  await new Promise(resolve => setTimeout(resolve, 1100));
  await source.ensureFresh();
  assert.equal(calls, 1, 'an unchanged profile is not read again');
  value = 'two';
  await writeFile(join(home, '.zshrc'), 'export FOO=two\n');
  await new Promise(resolve => setTimeout(resolve, 1100));
  await source.ensureFresh();
  assert.equal(calls, 2);
  assert.equal(source.host().FOO, 'two');
  assert.equal(source.diagnostics().refresh.trigger, 'profile-change');
});

test('a failed refresh keeps the last good environment and reports why', posixOnly, async t => {
  const home = await realpath(await mkdtemp(join(tmpdir(), 'nesvo-env-unit-')));
  t.after(() => rm(home, { recursive: true, force: true }));
  const shell = join(home, 'fake-zsh');
  await writeFile(shell, '#!/bin/sh\n');
  let fail = false;
  const run = async (_command, args) => {
    if (fail) return { state: 'timed-out', code: null, durationMs: 5000, stdout: '' };
    const local = captureMarkers(/__NESVO_ENV_([0-9a-f]+)_START__/.exec(args.at(-1))[1]);
    return { state: 'exited', code: 0, durationMs: 3, stdout: local.start + 'PATH=/usr/bin\0FOO=kept\0' + local.end };
  };
  const source = new TerminalEnvironment().reset({ HOME: home, PATH: '/usr/bin', SHELL: shell }, 'linux', { run, systemUptime: () => 86_400 });
  await source.initialize();
  fail = true;
  await source.refresh('owner');
  assert.equal(source.host().FOO, 'kept');
  const diagnostics = source.diagnostics();
  assert.equal(diagnostics.source, 'login-shell');
  assert.equal(diagnostics.refresh.state, 'failed');
  assert.match(diagnostics.refresh.failure, /did not answer/);
});

test('a real POSIX shell with a fixture profile reports its environment', posixOnly, async t => {
  const home = await realpath(await mkdtemp(join(tmpdir(), 'nesvo-env-unit-')));
  t.after(() => rm(home, { recursive: true, force: true }));
  await mkdir(join(home, 'tools'));
  const shells = ['/bin/zsh', '/bin/bash'];
  for (const shell of shells) {
    try {
      await realpath(shell);
    } catch {
      t.diagnostic(`${shell} is not installed on this runner.`);
      continue;
    }
    await writeFile(
      join(home, '.zshrc'),
      `echo noisy profile\nexport FIXTURE_ZSH='from zshrc'\nexport PATH="${join(home, 'tools')}:$PATH"\n`,
    );
    await writeFile(
      join(home, '.bashrc'),
      `echo noisy profile\nexport FIXTURE_BASH="line one\nline two"\nexport PATH="${join(home, 'tools')}:$PATH"\n`,
    );
    await writeFile(join(home, '.bash_profile'), '. "$HOME/.bashrc"\n');
    const source = new TerminalEnvironment().reset(
      { HOME: home, ZDOTDIR: home, PATH: '/usr/bin:/bin', SHELL: shell, USER: 'fixture' },
      process.platform,
    );
    await source.initialize();
    const diagnostics = source.diagnostics();
    assert.equal(diagnostics.source, 'login-shell', JSON.stringify(diagnostics.attempts));
    assert.equal(diagnostics.shell, shell);
    const environment = source.host();
    if (shell.endsWith('zsh')) assert.equal(environment.FIXTURE_ZSH, 'from zshrc');
    else assert.equal(environment.FIXTURE_BASH, 'line one\nline two');
    assert.ok(environment.PATH.split(':').includes(join(home, 'tools')));
    assert.equal(environment.TERM, undefined);
    assert.ok(diagnostics.variableNames.every(name => !name.includes('=')));
  }
});

test('step text references are found in every shell syntax', () => {
  assert.deepEqual(
    referencedVariables(
      'echo $GH_TOKEN ${NPM_TOKEN:-x} %API_KEY% $env:AZURE_SECRET $1 $$',
    ).sort(),
    ['API_KEY', 'AZURE_SECRET', 'GH_TOKEN', 'NPM_TOKEN'],
  );
  assert.deepEqual(
    restrictedReferences('gh pr list --repo $REPO; echo $GH_TOKEN $NPM_TOKEN', [
      'NPM_TOKEN',
    ]),
    ['GH_TOKEN'],
  );
  assert.match(
    withheldNotice(['GH_TOKEN', 'NPM_TOKEN']),
    /^Nesvo removed GH_TOKEN, NPM_TOKEN because .* needs: \[env:GH_TOKEN, env:NPM_TOKEN\]/,
  );
  assert.equal(withheldNotice([]), null);
});

test('a missing program is recognised by exit code and standard shell messages only', () => {
  assert.ok(missingProgramHint(127, ''));
  assert.ok(missingProgramHint(1, 'zsh: command not found: gh'));
  assert.ok(missingProgramHint(1, 'sh: 1: gh: not found'));
  assert.ok(
    missingProgramHint(
      1,
      "'gh' is not recognized as an internal or external command,",
    ),
  );
  assert.ok(
    missingProgramHint(
      1,
      "gh : The term 'gh' is not recognized as a name of a cmdlet, function, script file, or executable program.",
    ),
  );
  assert.equal(missingProgramHint(0, 'command not found'), null);
  assert.equal(missingProgramHint(2, 'cat: x: No such file or directory'), null);
});

const {
  captureWindowsShell,
  composeRegistryEnvironment,
  detectWindowsShell,
  msysRoot,
  parseRegistryOutput,
  sshAgentPipeAnswers,
  stripJsonComments,
  translateMsysPath,
  vscodeShell,
  windowsTerminalShell,
} = await load('windows');

test('the registry environment expands values and joins PATH machine first', () => {
  const machine = [
    { name: 'PATH', value: '%SystemRoot%\\system32;C:\\Tools', kind: 'REG_EXPAND_SZ' },
    { name: 'FOO', value: 'machine', kind: 'REG_SZ' },
    { name: 'BINARY', value: '', kind: 'other' },
  ];
  const user = [
    { name: 'Path', value: 'C:\\Tools;%USERPROFILE%\\bin', kind: 'REG_EXPAND_SZ' },
    { name: 'FOO', value: 'user', kind: 'REG_SZ' },
    { name: 'TEMP', value: '%USERPROFILE%\\AppData\\Local\\Temp', kind: 'REG_EXPAND_SZ' },
    { name: 'LITERAL', value: '%USERPROFILE%', kind: 'REG_SZ' },
  ];
  const result = composeRegistryEnvironment(machine, user, {
    SystemRoot: 'C:\\Windows',
    USERPROFILE: 'C:\\Users\\me',
  });
  assert.equal(
    result.Path,
    'C:\\Windows\\system32;C:\\Tools;C:\\Tools;C:\\Users\\me\\bin',
  );
  assert.equal(result.FOO, 'user');
  assert.equal(result.TEMP, 'C:\\Users\\me\\AppData\\Local\\Temp');
  assert.equal(result.LITERAL, '%USERPROFILE%');
  assert.equal(result.BINARY, undefined);
  assert.deepEqual(
    Object.keys(result).filter(key => key.toUpperCase() === 'PATH'),
    ['Path'],
  );
  const merged = composeEnvironment({
    platform: 'win32',
    inherited: { Path: 'C:\\Old;C:\\Tools', SystemRoot: 'C:\\Windows' },
    captured: result,
    injected: {},
    pathLayers: { setting: [], profile: [], fallback: [] },
    removals: [],
    additions: {},
    home: 'C:\\Users\\me',
  }).environment;
  assert.equal(
    merged.Path,
    'C:\\Windows\\system32;C:\\Tools;C:\\Users\\me\\bin;C:\\Old',
  );
});

test('registry output is read only between its markers', () => {
  const nonce = 'abc';
  assert.deepEqual(
    parseRegistryOutput(
      'profile noise__NESVO_REG_abc_START__{"machine":{"name":"A","value":"1","kind":"String"},"user":[{"name":"B","value":"%X%","kind":"ExpandString"}]}__NESVO_REG_abc_END__',
      nonce,
    ),
    {
      machine: [{ name: 'A', value: '1', kind: 'REG_SZ' }],
      user: [{ name: 'B', value: '%X%', kind: 'REG_EXPAND_SZ' }],
    },
  );
  assert.equal(parseRegistryOutput('no markers', nonce), null);
});

const windowsTools = async t => {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'nesvo-env-win-')));
  t.after(() => rm(root, { recursive: true, force: true }));
  for (const name of ['pwsh.exe', 'cmd.exe', 'powershell.exe'])
    await writeFile(join(root, name), '');
  return root;
};

test(
  'the Windows Terminal default profile names the source shell',
  {
    skip:
      process.platform === 'win32'
        ? false
        : 'Resolves Windows executables on the file system, which needs Windows paths.',
  },
  async t => {
  const tools = await windowsTools(t);
  const environment = { SystemRoot: 'C:\\Windows', PATH: tools, PATHEXT: '.EXE;.CMD' };
  const settings = `{
    // comments and trailing commas are allowed
    "$help": "https://aka.ms/terminal-documentation",
    "defaultProfile": "{61c54bbd-c2c6-5271-96e7-009a87ff44bf}",
    "profiles": {
      "list": [
        { "guid": "{574e775e-4f2a-5b96-ac1e-a2962a402336}", "source": "Windows.Terminal.PowershellCore", },
        { "guid": "{61C54BBD-C2C6-5271-96E7-009A87FF44BF}", "name": "Windows PowerShell", "commandline": "%SystemRoot%\\\\System32\\\\WindowsPowerShell\\\\v1.0\\\\powershell.exe -NoLogo" },
      ],
    },
  }`;
  assert.equal(
    windowsTerminalShell(settings, environment),
    'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe',
  );
  const core = settings.replace(
    '{61c54bbd-c2c6-5271-96e7-009a87ff44bf}',
    '{574e775e-4f2a-5b96-ac1e-a2962a402336}',
  );
  assert.equal(windowsTerminalShell(core, environment), join(tools, 'pwsh.exe'));
  for (const malformed of [
    '{"defaultProfile": "x", "profiles": {"list": {}}}',
    '{"defaultProfile": 7, "profiles": {"list": [{"guid": "7"}]}}',
    '{"defaultProfile": "x", "profiles": {"list": [null, 3, {"name": "x", "commandline": "cmd.exe"}]}}',
  ])
    assert.doesNotThrow(() => windowsTerminalShell(malformed, environment));
  assert.equal(
    windowsTerminalShell(
      '{"defaultProfile": "x", "profiles": {"list": [null, {"name": "x", "commandline": "cmd.exe"}]}}',
      environment,
    ),
    join(tools, 'cmd.exe'),
  );
  assert.ok(stripJsonComments('{"a":"//kept"}').includes('//kept'));
  assert.equal(
    vscodeShell(
      '{"terminal.integrated.defaultProfile.windows": "Command Prompt"}',
      environment,
    ),
    join(tools, 'cmd.exe'),
  );
  const read = path =>
    path.includes('WindowsTerminal')
      ? core
      : path.endsWith('settings.json')
        ? '{"terminal.integrated.defaultProfile.windows": "Command Prompt"}'
        : null;
  const local = join(tools, 'local');
  await mkdir(join(local, 'Packages', 'Microsoft.WindowsTerminal_8wekyb3d8bbwe'), {
    recursive: true,
  });
  const detectionEnvironment = { ...environment, LOCALAPPDATA: local, APPDATA: tools };
  assert.deepEqual(detectWindowsShell(null, detectionEnvironment, read), {
    shell: join(tools, 'pwsh.exe'),
    origin: 'windows-terminal',
  });
  assert.deepEqual(
    detectWindowsShell(null, detectionEnvironment, path =>
      path.includes('WindowsTerminal') ? null : read(path),
    ),
    { shell: join(tools, 'cmd.exe'), origin: 'vscode' },
  );
  assert.deepEqual(
    detectWindowsShell(
      { shell: 'D:\\Shells\\nu.exe', origin: 'setting' },
      detectionEnvironment,
      read,
    ),
    { shell: 'D:\\Shells\\nu.exe', origin: 'setting' },
  );
  assert.equal(detectWindowsShell(null, detectionEnvironment, () => null), null);
  },
);

test('Git Bash paths are translated to Windows paths', () => {
  assert.equal(msysRoot('C:\\Program Files\\Git\\usr\\bin\\bash.exe'), 'C:\\Program Files\\Git');
  assert.equal(msysRoot('C:\\Program Files\\Git\\bin\\bash.exe'), 'C:\\Program Files\\Git');
  assert.equal(
    translateMsysPath(
      '/c/Users/me/bin:/usr/bin:/mingw64/bin:/d/x y:/c',
      'C:\\Program Files\\Git',
    ),
    'C:\\Users\\me\\bin;C:\\Program Files\\Git\\usr\\bin;C:\\Program Files\\Git\\mingw64\\bin;D:\\x y;C:\\',
  );
});

test('a PowerShell read that hangs stops at the time limit', async () => {
  const calls = [];
  const outcome = await captureWindowsShell(
    { shell: 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe', origin: 'registry' },
    { SystemRoot: 'C:\\Windows' },
    true,
    async (command, args, options) => {
      calls.push({ args, timeoutMs: options.timeoutMs });
      return { state: 'timed-out', stdout: '', code: null, durationMs: options.timeoutMs };
    },
  );
  assert.equal(outcome.state, 'timed-out');
  assert.equal(outcome.capture, null);
  assert.match(outcome.detail, /5 seconds/);
  assert.equal(calls[0].timeoutMs, 5000);
  assert.ok(!calls[0].args.includes('-NoProfile'));
  const parsed = await captureWindowsShell(
    { shell: 'C:\\pwsh.exe', origin: 'setting' },
    {},
    false,
    async (_command, args) => {
      const script = args.at(-1);
      const start = /'(__NESVO_ENV_[0-9a-f]+_START__)'/.exec(script)[1];
      const end = /'(__NESVO_ENV_[0-9a-f]+_END__)'/.exec(script)[1];
      assert.ok(args.includes('-NoProfile'));
      return {
        state: 'exited',
        code: 0,
        durationMs: 12,
        stdout:
          'Loading personal profile...' +
          start +
          JSON.stringify([
            { Name: 'Path', Value: 'C:\\fnm;C:\\Windows' },
            { Name: 'FNM_DIR', Value: 'C:\\fnm' },
          ]) +
          end,
      };
    },
  );
  assert.equal(parsed.state, 'resolved');
  assert.deepEqual(parsed.capture.parsed.variables, {
    Path: 'C:\\fnm;C:\\Windows',
    FNM_DIR: 'C:\\fnm',
  });
});

test(
  'the SSH agent check answers only when the named pipe accepts a connection',
  {
    skip:
      process.platform === 'win32'
        ? false
        : 'Named pipes exist only on Windows; macOS and Linux report SSH_AUTH_SOCK.',
  },
  async t => {
    const { createServer } = await import('node:net');
    const pipe = `\\\\.\\pipe\\nesvo-test-agent-${process.pid}-${Date.now()}`;
    assert.equal(await sshAgentPipeAnswers(pipe), false);
    const server = createServer(socket => socket.end());
    await new Promise(resolve => server.listen(pipe, resolve));
    t.after(() => server.close());
    assert.equal(await sshAgentPipeAnswers(pipe), true);
  },
);

test('a capture in a project folder runs the folder hooks after changing into it', () => {
  const zsh = captureArguments('zsh', markers, {
    loadProfile: true,
    folder: '/work/project',
  })[3];
  assert.match(zsh, /cd -- '\/work\/project' 2>\/dev\/null; /);
  assert.match(zsh, /direnv export zsh/);
  assert.match(zsh, /mise hook-env -s zsh/);
  assert.match(zsh, /\[ -f \.nvmrc \] && command -v nvm/);
  assert.ok(zsh.indexOf('direnv') < zsh.indexOf(markers.start));
  const fish = captureArguments('fish', markers, {
    loadProfile: true,
    folder: '/work/project',
  }).at(-1);
  assert.match(fish, /direnv export fish 2>\/dev\/null \| source/);
  assert.doesNotMatch(
    captureArguments('bash', markers, { loadProfile: true }).at(-1),
    /direnv/,
  );
});

test('switches that silence profile side effects never reach sessions', () => {
  assert.equal(CAPTURE_NEUTRALIZERS.TMUX, 'nesvo-environment-read');
  const { environment } = composeEnvironment({
    platform: 'linux',
    inherited: { PATH: '/usr/bin', TMUX: '/tmp/tmux-1/default,1,0' },
    captured: { PATH: '/usr/bin', ...CAPTURE_NEUTRALIZERS, KEEP: '1' },
    injected: CAPTURE_NEUTRALIZERS,
    pathLayers: { setting: [], profile: [], fallback: [] },
    removals: [],
    additions: {},
    home: '/home/me',
  });
  assert.equal(environment.TMUX, '/tmp/tmux-1/default,1,0');
  assert.equal(environment.DISABLE_AUTO_UPDATE, undefined);
  assert.equal(environment.KEEP, '1');
});

test('an ssh-agent started by the profile during the read is stopped', posixOnly, async t => {
  const directory = await realpath(await mkdtemp(join(tmpdir(), 'nesvo-env-agent-')));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const agent = join(directory, 'ssh-agent');
  const { copyFile } = await import('node:fs/promises');
  const { spawn } = await import('node:child_process');
  const start = async () => {
    const child = spawn(agent, ['60'], { stdio: 'ignore' });
    const exited = new Promise(resolve => child.once('exit', resolve));
    t.after(() => child.kill('SIGKILL'));
    await new Promise(resolve => setTimeout(resolve, 300));
    return { child, exited };
  };
  await copyFile('/bin/sleep', agent);
  await chmod(agent, 0o755);
  let { child, exited } = await start();
  if (child.exitCode !== null) {
    await writeFile(agent, '#!/bin/sh\nwhile :; do sleep 1; done\n');
    ({ child, exited } = await start());
  }
  const variables = {
    SSH_AGENT_PID: String(child.pid),
    SSH_AUTH_SOCK: '/tmp/ssh-new/agent.1',
    OTHER: 'kept',
  };
  assert.equal(
    await stopProfileAgent(variables, { SSH_AUTH_SOCK: '/private/launchd/Listeners' }, 5000),
    true,
  );
  await exited;
  assert.deepEqual(variables, {
    SSH_AUTH_SOCK: '/private/launchd/Listeners',
    OTHER: 'kept',
  });
  assert.equal(
    await stopProfileAgent({ SSH_AGENT_PID: '42' }, { SSH_AGENT_PID: '42' }, 5000),
    false,
  );
  const existing = await start();
  await new Promise(resolve => setTimeout(resolve, 2500));
  const reconnected = {
    SSH_AGENT_PID: String(existing.child.pid),
    SSH_AUTH_SOCK: '/tmp/ssh-existing/agent.1',
  };
  assert.equal(await stopProfileAgent(reconnected, {}, 200), false);
  assert.equal(existing.child.exitCode, null, 'an agent older than the read keeps running');
  assert.deepEqual(reconnected, {
    SSH_AGENT_PID: String(existing.child.pid),
    SSH_AUTH_SOCK: '/tmp/ssh-existing/agent.1',
  });
});

test('a shell that exited is read even while a background process holds its output', posixOnly, async () => {
  const result = await runCaptureProcess(
    '/bin/sh',
    ['-c', "printf 'complete'; sleep 30 &"],
    { env: { PATH: '/usr/bin:/bin' }, cwd: '/', timeoutMs: 5000 },
  );
  assert.equal(result.state, 'exited');
  assert.equal(result.stdout, 'complete');
  assert.ok(result.durationMs < 4000, `took ${result.durationMs} ms`);
});

test('children start with the open file limit and umask of the shell', posixOnly, async t => {
  const home = await realpath(await mkdtemp(join(tmpdir(), 'nesvo-env-limits-')));
  t.after(() => rm(home, { recursive: true, force: true }));
  const shell = join(home, 'fake-zsh');
  await writeFile(shell, '#!/bin/sh\n');
  const mask = process.umask() === 0o027 ? '0077' : '0027';
  const run = async (_command, args) => {
    const local = captureMarkers(/__NESVO_ENV_([0-9a-f]+)_START__/.exec(args.at(-1))[1]);
    return {
      state: 'exited',
      code: 0,
      durationMs: 3,
      stdout: local.start + 'PATH=/usr/bin\0' + local.end + local.limits + `256 ${mask}`,
    };
  };
  const source = new TerminalEnvironment().reset(
    { HOME: home, PATH: '/usr/bin', SHELL: shell },
    'linux',
    { run },
  );
  await source.initialize();
  assert.deepEqual(source.limits(), { openFiles: 256, umask: mask });
  const launch = source.launchWithLimits('/usr/bin/env', ['true']);
  assert.equal(launch.command, '/bin/sh');
  assert.match(launch.args[1], new RegExp(`umask ${mask}`));
  assert.deepEqual(launch.args.slice(2), ['/usr/bin/env', 'true']);
  assert.equal(source.diagnostics().limits.umask, mask);
});

test('Git subprocesses keep the stored Windows spelling of Path and SystemRoot', async t => {
  const output = mkdtempSync(join(tmpdir(), 'nesvo-env-git-'));
  t.after(() => rm(output, { recursive: true, force: true }));
  const sourceRoot = fileURLToPath(new URL('../src/', import.meta.url));
  execFileSync(
    process.platform === 'win32' ? 'bun.exe' : 'bun',
    [
      'build',
      join(sourceRoot, 'environment', 'source.ts'),
      join(sourceRoot, 'workspace', 'isolation.ts'),
      '--target=node',
      '--splitting',
      '--outdir',
      output,
    ],
    { stdio: ['ignore', 'ignore', 'inherit'], timeout: 120_000 },
  );
  const { terminalEnvironment } = await import(
    pathToFileURL(join(output, 'environment', 'source.js')).href
  );
  const { gitEnvironment } = await import(
    pathToFileURL(join(output, 'workspace', 'isolation.js')).href
  );
  terminalEnvironment.reset(
    {
      Path: 'C:\\Program Files\\Git\\cmd;C:\\Windows',
      SystemRoot: 'C:\\Windows',
      USERPROFILE: 'C:\\Users\\me',
      NESVO_LOGIN_SHELL: 'off',
    },
    'win32',
  );
  const environment = gitEnvironment();
  assert.equal(environment.Path, 'C:\\Program Files\\Git\\cmd;C:\\Windows');
  assert.equal(environment.SystemRoot, 'C:\\Windows');
  assert.equal(environment.USERPROFILE, 'C:\\Users\\me');
  assert.equal(environment.GIT_TERMINAL_PROMPT, '0');
});

test(
  'a PowerShell step reports the status of its last command',
  {
    timeout: 120_000,
    skip: process.platform === 'win32' ? false : 'PowerShell steps run on Windows only.',
  },
  async t => {
    const output = mkdtempSync(join(tmpdir(), 'nesvo-env-step-'));
    t.after(() => rm(output, { recursive: true, force: true }));
    execFileSync(
      'bun.exe',
      [
        'build',
        fileURLToPath(new URL('../src/workflows/steps/command.ts', import.meta.url)),
        '--target=node',
        '--outdir',
        output,
      ],
      { stdio: ['ignore', 'ignore', 'inherit'], timeout: 120_000 },
    );
    const { prepareShell } = await import(
      pathToFileURL(join(output, 'command.js')).href
    );
    const status = async body => {
      const shell = await prepareShell(body, 'powershell');
      try {
        execFileSync(shell.command, shell.args, { stdio: 'ignore', timeout: 60_000 });
        return 0;
      } catch (error) {
        return error.status;
      } finally {
        await shell.dispose();
      }
    };
    assert.equal(await status('cmd.exe /c exit 7'), 7);
    assert.equal(await status('Get-Item -LiteralPath C:/nesvo-missing-item'), 1);
    assert.equal(await status('cmd.exe /c exit 7\nWrite-Output done'), 0);
    assert.equal(await status('exit 4'), 4);
  },
);

test(
  'Command Prompt values keep characters outside ASCII',
  {
    timeout: 60_000,
    skip: process.platform === 'win32' ? false : 'Starts the Windows Command Prompt.',
  },
  async () => {
    const shell = join(process.env.SystemRoot ?? 'C:/Windows', 'System32', 'cmd.exe');
    const captured = await captureWindowsShell(
      { shell, origin: 'setting' },
      {
        SystemRoot: process.env.SystemRoot ?? 'C:/Windows',
        FIXTURE_ACCENTED: 'café ząb 日本',
      },
      false,
    );
    assert.equal(captured.state, 'resolved', captured.detail ?? '');
    assert.equal(captured.capture.parsed.variables.FIXTURE_ACCENTED, 'café ząb 日本');
  },
);

const fakeShell = async t => {
  const home = await realpath(await mkdtemp(join(tmpdir(), 'nesvo-env-source-')));
  t.after(() => rm(home, { recursive: true, force: true }));
  const shell = join(home, 'fake-zsh');
  await writeFile(shell, '#!/bin/sh\n');
  return { home, shell };
};

const shellRunner = variables => async (_command, args) => {
  const local = captureMarkers(/__NESVO_ENV_([0-9a-f]+)_START__/.exec(args.at(-1))[1]);
  const current = await variables();
  return {
    state: 'exited',
    code: 0,
    durationMs: 3,
    stdout:
      local.start +
      Object.entries(current)
        .map(([name, value]) => `${name}=${value}\0`)
        .join('') +
      local.end,
  };
};

test('a setting change during a running read gets its own read', async t => {
  const { home, shell } = await fakeShell(t);
  let release;
  let calls = 0;
  let value = 'before';
  const run = shellRunner(async () => {
    calls += 1;
    const seen = value;
    if (calls === 1) await new Promise(resolve => (release = resolve));
    return { PATH: '/usr/bin', CHOSEN: seen };
  });
  const source = new TerminalEnvironment().reset(
    { HOME: home, PATH: '/usr/bin', SHELL: shell },
    'linux',
    { run, systemUptime: () => 86_400 },
  );
  const started = source.refresh('start');
  while (!release) await new Promise(resolve => setTimeout(resolve, 5));
  value = 'after';
  const changed = source.refresh('setting');
  release();
  await started;
  await changed;
  assert.equal(calls, 2);
  assert.equal(source.host().CHOSEN, 'after');
  assert.equal(source.diagnostics().refresh.trigger, 'setting');
});

test('the host keeps the original inherited value and the captured values it was handed', async t => {
  const { home, shell } = await fakeShell(t);
  let exported = true;
  const run = shellRunner(async () => ({
    PATH: '/usr/bin',
    ...(exported ? { EDITOR: 'nvim' } : {}),
  }));
  const desktop = new TerminalEnvironment().reset(
    { HOME: home, PATH: '/usr/bin', SHELL: shell, EDITOR: 'vi' },
    'linux',
    { run, systemUptime: () => 86_400 },
  );
  await desktop.refresh('start');
  const handed = desktop.handover({ state: 'not-applicable', location: null });
  assert.equal(handed.EDITOR, 'nvim');
  const host = new TerminalEnvironment().reset(handed, 'linux', {
    run,
    systemUptime: () => 86_400,
  });
  await host.initialize();
  assert.equal(host.host().EDITOR, 'nvim');
  exported = false;
  await host.refresh('owner');
  assert.equal(host.host().EDITOR, 'vi');

  const registryHost = new TerminalEnvironment().reset(
    {
      Path: 'C:/Windows',
      SystemRoot: 'C:/Windows',
      FROM_REGISTRY: 'registry-value',
      NESVO_ENVIRONMENT_HANDOVER: encodeHandover({
        source: 'registry',
        shell: null,
        shellKind: null,
        shellOrigin: 'registry',
        loadProfile: true,
        durationMs: 5,
        capturedAt: new Date().toISOString(),
        attempts: [],
        inheritedNames: ['Path', 'SystemRoot'],
        inheritedValues: {},
        inheritedPath: 'C:/Windows',
        fallbackPath: null,
        launch: { state: 'not-applicable', location: null },
        openFiles: null,
        umask: null,
      }),
    },
    'win32',
  );
  assert.equal(registryHost.host().FROM_REGISTRY, 'registry-value');
});

test('a failed registry read keeps the last registry environment and is retried later', async () => {
  let fail = false;
  const run = async (_command, args) => {
    if (fail) return { state: 'failed', code: null, durationMs: 1, stdout: '' };
    const nonce = /__NESVO_REG_([0-9a-f]+)_START__/.exec(args.at(-1))[1];
    return {
      state: 'exited',
      code: 0,
      durationMs: 1,
      stdout: `__NESVO_REG_${nonce}_START__${JSON.stringify({
        machine: [{ name: 'FROM_REGISTRY', value: 'kept', kind: 'String' }],
        user: [],
      })}__NESVO_REG_${nonce}_END__`,
    };
  };
  const source = new TerminalEnvironment().reset(
    { Path: '', SystemRoot: 'C:/Windows' },
    'win32',
    { run },
  );
  await source.refresh('start');
  assert.equal(source.diagnostics().source, 'registry');
  assert.equal(source.host().FROM_REGISTRY, 'kept');
  fail = true;
  await source.refresh('owner');
  assert.equal(source.host().FROM_REGISTRY, 'kept');
  assert.equal(source.diagnostics().refresh.state, 'failed');
  assert.equal(source.diagnostics().source, 'registry');
  const probe = await source.probe({ variable: 'path' });
  assert.equal(probe.current.variablePresent, true);
});

test(
  'Load shell profile off skips the PowerShell profile fallback',
  {
    skip:
      process.platform === 'win32'
        ? false
        : 'Resolves Windows executables on the file system, which needs Windows paths.',
  },
  async t => {
  const tools = await windowsTools(t);
  const run = async (command, args) => {
    const nonce = /__NESVO_REG_([0-9a-f]+)_START__/.exec(args.at(-1))?.[1];
    if (!nonce) throw new Error(`unexpected start of ${command}`);
    return {
      state: 'exited',
      code: 0,
      durationMs: 1,
      stdout: `__NESVO_REG_${nonce}_START__{"machine":[],"user":[]}__NESVO_REG_${nonce}_END__`,
    };
  };
  const source = new TerminalEnvironment().reset(
    { Path: tools, PATHEXT: '.EXE', SystemRoot: 'C:/Windows' },
    'win32',
    { run },
  );
  source.configure({ loadProfile: () => false });
  await source.refresh('start');
  assert.ok(
    !source.diagnostics().attempts.some(attempt => attempt.step === 'powershell-profile'),
  );
  },
);

test('a project marker that is a named pipe does not block the host', posixOnly, async t => {
  const { home, shell } = await fakeShell(t);
  await chmod(shell, 0o755);
  const project = join(home, 'project');
  await mkdir(project);
  execFileSync('mkfifo', [join(project, '.envrc')]);
  let folderReads = 0;
  const run = shellRunner(async () => {
    folderReads += 1;
    return { PATH: '/usr/bin', FROM: 'shell' };
  });
  const source = new TerminalEnvironment().reset(
    { HOME: home, PATH: '/usr/bin', SHELL: shell },
    'linux',
    { run, systemUptime: () => 86_400 },
  );
  await source.initialize();
  await source.prepareFolder(project);
  assert.equal(folderReads, 2);
  assert.equal(source.host(project).FROM, 'shell');
});
