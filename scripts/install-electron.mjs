import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const skip = ['1', 'true'].includes(
  String(process.env.ELECTRON_SKIP_BINARY_DOWNLOAD ?? '').toLowerCase(),
);

const installElectron = () => {
  const root = dirname(dirname(fileURLToPath(import.meta.url)));
  const require = createRequire(join(root, 'apps', 'desktop', 'package.json'));
  let directory;
  try {
    directory = dirname(require.resolve('electron/package.json'));
  } catch {
    console.error(
      'Electron is not installed. Run `bun install --frozen-lockfile` from the repository root.',
    );
    return 1;
  }
  const result = spawnSync(process.execPath, [join(directory, 'install.js')], {
    cwd: directory,
    stdio: 'inherit',
  });
  if (result.status === 0) return 0;
  console.error(
    'The Electron executable could not be downloaded. Check the network connection and run `node scripts/install-electron.mjs` from the repository root.',
  );
  return 1;
};

process.exitCode = skip ? 0 : installElectron();
