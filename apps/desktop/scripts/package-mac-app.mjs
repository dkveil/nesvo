import { rename, symlink } from 'node:fs/promises';
import { join } from 'node:path';
import brandMacHelpers from './brand-mac-helpers.mjs';

export default async function packageMacApp(context) {
  if (context.electronPlatformName !== 'darwin') return;
  await brandMacHelpers(context);
  const contents = join(
    context.appOutDir,
    `${context.packager.appInfo.productFilename}.app`,
    'Contents',
  );
  const notices = 'THIRD_PARTY_NOTICES.md';
  for (const name of [
    'LICENSE.nesvo',
    notices,
    'THIRD_PARTY_DIFF_LICENSES.txt',
  ]) {
    await rename(join(contents, name), join(contents, 'Resources', name));
  }
  await symlink(join('Resources', notices), join(contents, notices));
}
