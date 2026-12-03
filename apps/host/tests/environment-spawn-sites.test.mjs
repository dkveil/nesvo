import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));

const viaCaller = {
  'apps/host/src/process/owned-process.ts':
    'Runs a process with the env its caller built from the source.',
  'apps/host/src/workflows/steps/process.ts':
    'Runs a step process with the env its caller built from the source.',
  'apps/host/src/workflows/steps/command.ts':
    'Uses execution.environment, which the workflow runner takes from the source before each step.',
  'apps/host/src/workflows/signing-preflight.ts':
    'Uses execution.environment from the workflow runner.',
  'apps/host/src/scheduled-jobs/profile.ts':
    'Runs commands through runDirectCommand, which takes the source.',
  'apps/host/src/session-message-watchers.ts':
    'Runs watcher commands through runDirectCommand.',
  'apps/host/src/workflows/external-adapter.ts':
    'Runs adapter commands through runDirectCommand.',
  'apps/host/src/workspace/custom-worktree-providers.ts':
    'Runs worktree provider commands through runDirectCommand.',
  'apps/host/src/worktree-recipes/service.ts':
    'Runs recipe commands through runDirectCommand.',
  'apps/host/src/environment/source.ts':
    'The source itself reads limits and checks credentials with the environment it composed.',
  'apps/host/src/environment/capture.ts':
    'Starts the source shell itself with the launch environment.',
  'apps/host/src/workspace/git-branch.ts':
    'Starts the Nesvo runtime to read .git files with a fixed environment and no PATH, so no user program runs.',
  'apps/host/src/process/test-command-audit.ts':
    'Records spawns in test mode and starts nothing.',
  'apps/host/src/providers/mcp-native.ts':
    'Uses child process types only.',
  'apps/desktop/src/main/host-client.ts':
    'Starts the host with the main process environment after it was hydrated from the source.',
};

const rawEnvironment = {
  'apps/desktop/src/main/host-client.ts':
    'Starts the host with the main process environment after it was hydrated from the source.',
  'apps/host/src/providers/profiles.ts':
    'Checks the owner of a provider profile folder with Windows PowerShell in the host process environment, a Nesvo check rather than a user program.',
};

const walk = directory =>
  readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return walk(path);
    return entry.name.endsWith('.ts') ? [path] : [];
  });

const spawnPattern =
  /from 'node:child_process'|\brunOwnedProcess\(|\brunDirectCommand\(|utilityProcess\.fork\(/;
const sourcePattern =
  /from '(?:\.\.?\/)+(?:environment\/source|environment\/desktop)'|from '\.\/source'|from '@nesvo\/host\/terminal-environment'/;

test('every process launch takes its environment from the terminal environment source', () => {
  const files = [
    ...walk(join(root, 'apps/host/src')),
    ...walk(join(root, 'apps/desktop/src/main')),
  ];
  const offenders = [];
  const seen = new Set();
  for (const file of files) {
    const name = relative(root, file).replaceAll('\\', '/');
    const text = readFileSync(file, 'utf8');
    if (!spawnPattern.test(text)) continue;
    seen.add(name);
    if (sourcePattern.test(text) || Object.hasOwn(viaCaller, name)) continue;
    offenders.push(name);
  }
  assert.deepEqual(
    offenders,
    [],
    'These files start processes without the terminal environment source. Import terminalEnvironment from apps/host/src/environment/source.ts, or document why the environment comes from the caller.',
  );
  for (const name of Object.keys(viaCaller))
    assert.ok(seen.has(name), `${name} no longer starts processes; remove it from the list.`);
});

test('no process launch spreads the raw host environment', () => {
  const files = [
    ...walk(join(root, 'apps/host/src')),
    ...walk(join(root, 'apps/desktop/src/main')),
  ].filter(file => !file.replaceAll('\\', '/').includes('/environment/'));
  const offenders = files.flatMap(file => {
    const name = relative(root, file).replaceAll('\\', '/');
    if (Object.hasOwn(rawEnvironment, name)) return [];
    return readFileSync(file, 'utf8')
      .split('\n')
      .flatMap((line, index) =>
        /\.\.\.process\.env\b|env:\s*process\.env\b|Object\.entries\(process\.env\)/.test(line)
          ? [`${name}:${index + 1}`]
          : [],
      );
  });
  assert.deepEqual(offenders, []);
});
