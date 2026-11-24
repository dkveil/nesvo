import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { createConnection } from 'node:net';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import {
  autonomyClientReplySchema,
  computerAutonomyInputSchema,
  raisesAutonomy,
  type ComputerAutonomyInput,
  type ComputerAutonomyResult,
} from '@nesvo/contracts';
import { readFrames, sendFrame } from '../daemon-channel';
import { lockDataDirectory, openDatabaseSync } from '../database';
import { PROVIDER_SESSION_VARIABLE } from '../process/provider-processes';
import {
  autonomyEndpoint,
  operatorKeyFile,
  operatorProofFile,
  operatorProofFolder,
} from './endpoint';
import { AutonomyRefusal, AutonomyService } from './service';

export class AutonomyClientError extends Error {
  constructor(
    message: string,
    readonly code = 'invalid-request',
  ) {
    super(message);
  }
}

const operatorSchema = z.strictObject({ computerId: z.uuid() });

export function localDataDirectory(env: NodeJS.ProcessEnv, chosen?: string) {
  if (chosen) return resolve(chosen);
  if (env.NESVO_DATA_DIR) return resolve(env.NESVO_DATA_DIR);
  const home = homedir();
  const support =
    process.platform === 'darwin'
      ? join(home, 'Library', 'Application Support')
      : process.platform === 'win32'
        ? (env.APPDATA ?? join(home, 'AppData', 'Roaming'))
        : (env.XDG_CONFIG_HOME ?? join(home, '.config'));
  return join(support, 'Nesvo', 'host');
}

function exchange(endpoint: string, request: unknown) {
  return new Promise<unknown>((done, reject) => {
    const socket = createConnection(endpoint);
    const fail = () => {
      socket.destroy();
      reject(new AutonomyClientError('offline', 'unavailable'));
    };
    const timer = setTimeout(fail, 120_000);
    const detach = readFrames(
      socket,
      256 * 1024,
      reply => {
        done(reply);
        socket.destroy();
      },
      fail,
    );
    socket.once('connect', () => sendFrame(socket, request));
    socket.on('error', fail);
    socket.once('close', () => {
      clearTimeout(timer);
      detach();
      reject(new AutonomyClientError('offline', 'unavailable'));
    });
  });
}

function offline(
  directory: string,
  command: ComputerAutonomyInput,
  source: 'cli' | 'mcp',
): ComputerAutonomyResult {
  if (
    command.action === 'resolve-waiting' ||
    command.action === 'apply-to-sessions'
  )
    throw new AutonomyClientError(
      'Start Nesvo on this computer to run this action.',
      'unavailable',
    );
  let ownership: DatabaseSync;
  try {
    ownership = lockDataDirectory(directory);
  } catch {
    throw new AutonomyClientError(
      'Nesvo is running on this computer but its local channel is unavailable.',
      'unavailable',
    );
  }
  let database: DatabaseSync | undefined;
  try {
    database = openDatabaseSync(directory);
    const service = new AutonomyService(database, () => undefined);
    const actor = { kind: 'operator', source } as const;
    if (command.action === 'set-level')
      return { autonomy: service.setLevel(command.level, actor) };
    if (command.action === 'set-override')
      return {
        autonomy: service.setOverride(
          {
            scope: command.scope,
            category: command.category,
            level: command.level,
          },
          actor,
        ),
      };
    if (command.action === 'remove-override')
      return { autonomy: service.removeOverride(command.id, actor) };
    if (command.action === 'decide')
      return { autonomy: service.state(), verdict: 'ask' };
    if (command.action === 'history')
      return {
        autonomy: service.state(),
        history: service.history({
          limit: command.limit ?? 50,
          before: command.before,
          category: command.category,
        }),
      };
    return { autonomy: service.state() };
  } catch (error) {
    if (error instanceof AutonomyRefusal)
      throw new AutonomyClientError(error.message, error.code);
    throw error;
  } finally {
    database?.close();
    ownership.close();
  }
}

export async function runAutonomyCommand(
  env: NodeJS.ProcessEnv,
  input: ComputerAutonomyInput,
  options: { dataDirectory?: string; source: 'cli' | 'mcp' },
): Promise<ComputerAutonomyResult> {
  const parsed = computerAutonomyInputSchema.safeParse(
    input.action === 'read' ||
      input.action === 'history' ||
      input.action === 'decide'
      ? input
      : { ...input, via: options.source },
  );
  if (!parsed.success)
    throw new AutonomyClientError('Check the autonomy command.');
  const command = parsed.data;
  const directory = localDataDirectory(env, options.dataDirectory);
  const file = join(directory, operatorKeyFile);
  const token = env.NESVO_CONFIG_TOKEN;
  let operator: z.infer<typeof operatorSchema> | null = null;
  if (existsSync(file)) {
    const stored = operatorSchema.safeParse(
      JSON.parse(readFileSync(file, 'utf8')),
    );
    operator = stored.success ? stored.data : null;
  }
  const insideSession =
    !!env[PROVIDER_SESSION_VARIABLE] &&
    (command.action === 'set-level' ||
      command.action === 'set-override' ||
      command.action === 'remove-override');
  const send = async (
    computerId: string,
    credential: object,
    sent: ComputerAutonomyInput = command,
  ) => {
    const reply = autonomyClientReplySchema.safeParse(
      await exchange(autonomyEndpoint(computerId), {
        credential,
        command: sent,
      }),
    );
    if (!reply.success)
      throw new AutonomyClientError(
        'Could not reach the local Nesvo host.',
        'unavailable',
      );
    if (!reply.data.ok)
      throw new AutonomyClientError(reply.data.message, reply.data.code);
    return reply.data.result;
  };
  const guard = (current: ComputerAutonomyResult) => {
    if (
      insideSession &&
      command.action === 'set-level' &&
      raisesAutonomy(current.autonomy.level, command.level)
    )
      throw new AutonomyClientError(
        'A session started by Nesvo cannot raise the autonomy level. Run this command yourself.',
        'unauthorized',
      );
    if (insideSession && command.action !== 'set-level')
      throw new AutonomyClientError(
        'A session started by Nesvo cannot change autonomy overrides. Run this command yourself.',
        'unauthorized',
      );
  };
  const asOperator = async (
    computerId: string,
    sent: ComputerAutonomyInput = command,
  ) => {
    const proof = randomBytes(32).toString('base64url');
    const path = operatorProofFile(directory, proof);
    try {
      await mkdir(join(directory, operatorProofFolder), {
        recursive: true,
        mode: 0o700,
      });
      await writeFile(path, '', { mode: 0o600, flag: 'wx' });
    } catch {
      throw new AutonomyClientError(
        'The local operator must be able to write to the Nesvo data directory.',
        'unauthorized',
      );
    }
    try {
      return await send(computerId, { kind: 'operator', proof }, sent);
    } finally {
      await rm(path, { force: true });
    }
  };
  if (operator) {
    try {
      if (insideSession)
        guard(await asOperator(operator.computerId, { action: 'read' }));
      return await asOperator(operator.computerId);
    } catch (error) {
      if (
        !(error instanceof AutonomyClientError) ||
        error.message !== 'offline'
      )
        throw error;
    }
  }
  if (token && !operator)
    return send(token.slice(0, 36), { kind: 'device', token }).catch(error => {
      throw error instanceof AutonomyClientError && error.message === 'offline'
        ? new AutonomyClientError(
            'Could not reach the selected Nesvo host.',
            'unavailable',
          )
        : error;
    });
  if (insideSession)
    guard(offline(directory, { action: 'read' }, options.source));
  return offline(directory, command, options.source);
}
