import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const rootPackage = JSON.parse(
  readFileSync(resolve(root, 'package.json'), 'utf8'),
);
const workspaces = {
  'apps/host-next': '@nesvo/host-next',
  'apps/desktop-next': '@nesvo/desktop-next',
  'packages/contracts-next': '@nesvo/contracts-next',
};
const eslint = new ESLint({ cwd: root });
const lint = async (relativePath, code) => {
  const [result] = await eslint.lintText(code, {
    filePath: resolve(root, relativePath),
  });
  return result.messages.map(message => message.ruleId);
};
const lines = count =>
  Array.from(
    { length: count },
    (_, index) => `export const value${index} = ${index};`,
  ).join('\n');

test('P0-1 the three workspaces are registered and covered by the root scripts', () => {
  for (const [directory, name] of Object.entries(workspaces)) {
    assert.ok(rootPackage.workspaces.includes(directory), directory);
    const manifest = JSON.parse(
      readFileSync(resolve(root, directory, 'package.json'), 'utf8'),
    );
    assert.equal(manifest.name, name);
    assert.equal(typeof manifest.scripts.typecheck, 'string');
    assert.match(
      rootPackage.scripts.lint,
      new RegExp(`(^| )${directory}( |$)`),
    );
  }
  assert.match(
    rootPackage.scripts.typecheck,
    /--filter '@nesvo\/\*' typecheck/,
  );
  assert.match(rootPackage.scripts['format:check'], /^prettier --check \.$/);
  const ignore = readFileSync(resolve(root, '.prettierignore'), 'utf8');
  for (const directory of Object.keys(workspaces))
    assert.match(ignore, new RegExp(`^!${directory}/\\*\\*$`, 'm'));
  assert.match(rootPackage.scripts.test, /&& bun run test:next$/);
  assert.match(rootPackage.scripts.check, /bun run test(\s|$)/);
  assert.match(
    rootPackage.scripts['test:next'],
    /apps\/host-next\/tests\/\*\.test\.mjs/,
  );
  assert.match(
    rootPackage.scripts['test:next'],
    /apps\/desktop-next\/tests\/\*\.test\.mjs/,
  );
  assert.match(
    rootPackage.scripts['smoke:next'],
    /&& node scripts\/next-smoke\.mjs$/,
  );
});

test('P0-2 ESLint rejects a 601-line file in every new workspace', async () => {
  for (const file of [
    'apps/host-next/src/lint-probe.ts',
    'apps/desktop-next/src/main/lint-probe.ts',
    'packages/contracts-next/src/lint-probe.ts',
    'apps/host-next/tests/lint-probe.test.mjs',
  ]) {
    assert.ok((await lint(file, lines(601))).includes('max-lines'), file);
    assert.ok(!(await lint(file, lines(600))).includes('max-lines'), file);
  }
});

test('P0-2 ESLint rejects imports from the old workspaces', async () => {
  const rule = 'nesvo-next/no-old-workspace-imports';
  const rejected = [
    [
      'apps/host-next/src/lint-probe.ts',
      "import { runHost } from '@nesvo/host';\nexport { runHost };",
    ],
    [
      'apps/host-next/src/lint-probe.ts',
      "export * from '@nesvo/contracts/workflow-share';",
    ],
    [
      'apps/host-next/src/lint-probe.ts',
      "import x from '../../host/src/host.ts';\nexport { x };",
    ],
    [
      'apps/desktop-next/src/main/lint-probe.ts',
      "export const load = () => import('../../../desktop/src/main/index.ts');",
    ],
    [
      'packages/contracts-next/src/lint-probe.ts',
      "export * from '../../contracts/src/index.ts';",
    ],
    [
      'apps/host-next/tests/lint-probe.test.mjs',
      "import '../../host/tests/claude-fixture.mjs';",
    ],
    [
      'apps/host-next/tests/lint-probe.test.mjs',
      "const { x } = require('../../web/src/x.ts');\nexport { x };",
    ],
  ];
  for (const [file, code] of rejected)
    assert.ok((await lint(file, code)).includes(rule), `${file}: ${code}`);
  const allowed = [
    [
      'apps/host-next/src/lint-probe.ts',
      "import { methods } from '@nesvo/contracts-next';\nexport { methods };",
    ],
    [
      'apps/desktop-next/src/main/lint-probe.ts',
      "import { startHost } from '@nesvo/host-next';\nexport { startHost };",
    ],
    [
      'apps/host-next/src/lint-probe.ts',
      "import { openDatabase } from './database/migrations.ts';\nexport { openDatabase };",
    ],
  ];
  for (const [file, code] of allowed)
    assert.ok(!(await lint(file, code)).includes(rule), `${file}: ${code}`);
});
