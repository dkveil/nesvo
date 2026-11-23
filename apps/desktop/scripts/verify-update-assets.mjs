import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

const [directory, platform = process.platform] = process.argv.slice(2);
assert.ok(directory, 'Pass the release output directory.');
assert.ok(
  platform === 'win32' || platform === 'darwin',
  'Unsupported platform.',
);
const expected =
  platform === 'win32'
    ? ['Nesvo-Windows-Setup.exe']
    : ['Nesvo-macOS-arm64.zip', 'Nesvo-macOS-x64.zip'];
const manifest = platform === 'win32' ? 'latest.yml' : 'latest-mac.yml';
const metadata = Bun.YAML.parse(
  await readFile(join(directory, manifest), 'utf8'),
);
const { version } = JSON.parse(
  await readFile(new URL('../package.json', import.meta.url), 'utf8'),
);
assert.equal(metadata.version, version);
assert.deepEqual(metadata.files.map(file => file.url).sort(), expected);
assert.ok(
  metadata.files.some(
    file => file.url === metadata.path && file.sha512 === metadata.sha512,
  ),
);
for (const file of metadata.files) {
  const payload = join(directory, file.url);
  assert.equal((await stat(payload)).size, file.size);
  const hash = createHash('sha512');
  for await (const chunk of createReadStream(payload)) hash.update(chunk);
  assert.equal(hash.digest('base64'), file.sha512);
  assert.ok((await stat(`${payload}.blockmap`)).size > 0);
}
console.log(
  `Verified ${manifest} and payloads for ${version}: ${expected.join(', ')}.`,
);
