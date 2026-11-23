import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { access, readdir, readlink, stat } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const [app, architecture] = process.argv.slice(2);
assert.ok(app && architecture, 'Pass the macOS app bundle and architecture.');

async function readFields(directory, fields) {
  const plist = join(directory, 'Contents', 'Info.plist');
  const values = await Promise.all(
    fields.map(async field => {
      const { stdout } = await run('/usr/bin/plutil', [
        '-extract',
        field,
        'raw',
        '-o',
        '-',
        plist,
      ]);
      return [field, stdout.trim()];
    }),
  );
  return Object.fromEntries(values);
}

const fields = ['CFBundleName', 'CFBundleDisplayName', 'CFBundleExecutable'];
const bundle = await readFields(app, [
  ...fields,
  'CFBundleIdentifier',
  'CFBundleIconFile',
]);
assert.deepEqual(bundle, {
  CFBundleName: 'Nesvo',
  CFBundleDisplayName: 'Nesvo',
  CFBundleExecutable: 'Nesvo',
  CFBundleIdentifier: 'app.nesvo.desktop',
  CFBundleIconFile: 'icon.icns',
});
await access(join(app, 'Contents', 'Resources', bundle.CFBundleIconFile));
const contents = join(app, 'Contents');
const notices = 'THIRD_PARTY_NOTICES.md';
for (const name of [
  'LICENSE.nesvo',
  notices,
  'THIRD_PARTY_DIFF_LICENSES.txt',
]) {
  assert.ok((await stat(join(contents, 'Resources', name))).isFile());
}
assert.equal(
  await readlink(join(contents, notices)),
  join('Resources', notices),
);

const frameworks = join(app, 'Contents', 'Frameworks');
const loginItems = join(app, 'Contents', 'Library', 'LoginItems');
const frameworkBundles = (await readdir(frameworks)).filter(name =>
  name.endsWith('.app'),
);
for (const name of [
  'Nesvo Helper.app',
  'Nesvo Helper (GPU).app',
  'Nesvo Helper (Renderer).app',
]) {
  assert.ok(frameworkBundles.includes(name), `Missing ${name}`);
}
const loginBundles = await readdir(loginItems).catch(error => {
  if (error.code === 'ENOENT') return [];
  throw error;
});
const helpers = await Promise.all(
  [
    ...frameworkBundles.sort().map(name => join(frameworks, name)),
    ...loginBundles
      .filter(name => name.endsWith('.app'))
      .sort()
      .map(name => join(loginItems, name)),
  ].map(async directory => {
    const name = basename(directory, '.app');
    assert.match(name, /^Nesvo (?:Login )?Helper(?: .+)?$/);
    const info = await readFields(directory, fields);
    for (const field of fields) assert.equal(info[field], name);
    await access(join(directory, 'Contents', 'MacOS', name));
    return name;
  }),
);
console.log(
  JSON.stringify({ macOSBranding: { architecture, bundle, helpers } }),
);
