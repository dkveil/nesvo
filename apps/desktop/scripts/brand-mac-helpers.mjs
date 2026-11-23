import { execFile } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

export default async function brandMacHelpers(context) {
  if (context.electronPlatformName !== 'darwin') return;
  const { productFilename } = context.packager.appInfo;
  const contents = join(
    context.appOutDir,
    `${productFilename}.app`,
    'Contents',
  );
  const frameworks = join(contents, 'Frameworks');
  const loginItems = join(contents, 'Library', 'LoginItems');
  const helpers = (await readdir(frameworks))
    .filter(
      name =>
        name.startsWith(`${productFilename} Helper`) && name.endsWith('.app'),
    )
    .map(name => join(frameworks, name));
  const loginHelper = `${productFilename} Login Helper.app`;
  const loginBundles = await readdir(loginItems).catch(error => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  if (loginBundles.includes(loginHelper))
    helpers.push(join(loginItems, loginHelper));
  await Promise.all(
    helpers.map(path =>
      run('/usr/bin/plutil', [
        '-replace',
        'CFBundleName',
        '-string',
        basename(path, '.app'),
        join(path, 'Contents', 'Info.plist'),
      ]),
    ),
  );
}
