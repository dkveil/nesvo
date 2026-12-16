import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const DATA_DIRECTORY_VARIABLE = 'NESVO_NEXT_DATA_DIR';
export const DEFAULT_DATA_DIRECTORY_NAME = '.nesvo-next';

export class DataDirectoryOwnedError extends Error {
  constructor(directory: string) {
    super(
      `Another Nesvo Next host already owns the data directory ${directory}.`,
    );
    this.name = 'DataDirectoryOwnedError';
  }
}

export const resolveDataDirectory = (
  environment: NodeJS.ProcessEnv = process.env,
): string => {
  const configured = environment[DATA_DIRECTORY_VARIABLE]?.trim();
  if (configured) {
    if (!isAbsolute(configured))
      throw new Error(`${DATA_DIRECTORY_VARIABLE} must be an absolute path.`);
    return resolve(configured);
  }
  return join(homedir(), DEFAULT_DATA_DIRECTORY_NAME);
};

export type DataDirectoryLock = { release: () => void };

export const lockDataDirectory = (directory: string): DataDirectoryLock => {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const ownership = new DatabaseSync(join(directory, 'ownership.sqlite'));
  try {
    ownership.exec('PRAGMA busy_timeout = 0; BEGIN EXCLUSIVE');
  } catch (error) {
    ownership.close();
    if ((error as { errcode?: number }).errcode === 5)
      throw new DataDirectoryOwnedError(directory);
    throw error;
  }
  let released = false;
  return {
    release: () => {
      if (released) return;
      released = true;
      ownership.close();
    },
  };
};
