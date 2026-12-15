import {
  constants,
  accessSync,
  opendirSync,
  realpathSync,
  statSync,
} from 'node:fs';
import { isAbsolute } from 'node:path';
import { HostRequestError } from '@nesvo/contracts-next';

const INVALID =
  'The folder does not exist or cannot be read. Enter the absolute path of a readable folder.';

export const validateFolder = (folder: string): string => {
  const trimmed = folder.trim();
  if (!trimmed || !isAbsolute(trimmed))
    throw new HostRequestError(
      'invalid_folder',
      'Enter an absolute folder path.',
    );
  try {
    const resolved = realpathSync(trimmed);
    if (!statSync(resolved).isDirectory()) throw new Error('not a directory');
    accessSync(resolved, constants.R_OK | constants.X_OK);
    opendirSync(resolved).closeSync();
    return resolved;
  } catch {
    throw new HostRequestError('invalid_folder', INVALID);
  }
};
