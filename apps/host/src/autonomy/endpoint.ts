import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import {
  autonomyClientRequestSchema,
  type AutonomyClientReply,
  type ComputerAutonomyInput,
  type ComputerAutonomyResult,
} from '@nesvo/contracts';
import { listenForDeviceRequests } from '../external-inbox';
import { SessionError } from '../sessions/session-error';
import { AutonomyRefusal, type AutonomyActor } from './service';

export const autonomyFrameLimit = 32 * 1024;
export const operatorKeyFile = 'autonomy-operator.json';

export function autonomyEndpoint(computerId: string) {
  return process.platform === 'win32'
    ? `\\\\.\\pipe\\nesvo-autonomy-${computerId}`
    : join(
        '/tmp',
        `nesvo-inbox-${process.getuid?.()}`,
        `autonomy-${computerId}.sock`,
      );
}

const digest = (value: string) => createHash('sha256').update(value).digest();

export async function listenForAutonomy(
  database: DatabaseSync,
  directory: string,
  computerId: string,
  execute: (
    input: ComputerAutonomyInput,
    actor: AutonomyActor,
  ) => Promise<ComputerAutonomyResult>,
) {
  const key = randomBytes(32).toString('base64url');
  const file = join(directory, operatorKeyFile);
  writeFileSync(file, JSON.stringify({ computerId, key }), { mode: 0o600 });
  const device = database.prepare(
    'SELECT id FROM configuration_devices WHERE token_hash = ?',
  );
  const reply = async (raw: unknown): Promise<AutonomyClientReply> => {
    const parsed = autonomyClientRequestSchema.safeParse(raw);
    if (!parsed.success)
      return {
        ok: false,
        code: 'invalid-request',
        message: 'The autonomy request is invalid.',
      };
    const { credential, command } = parsed.data;
    const operator =
      credential.kind === 'operator' &&
      timingSafeEqual(digest(credential.key), digest(key));
    const enrolled =
      credential.kind === 'device' &&
      credential.token.startsWith(`${computerId}.`) &&
      !!device.get(digest(credential.token).toString('hex'));
    if (!operator && !enrolled)
      return {
        ok: false,
        code: 'unauthorized',
        message: 'This credential is not accepted by this computer.',
      };
    const via = 'via' in command && command.via === 'mcp' ? 'mcp' : 'cli';
    try {
      return {
        ok: true,
        result: await execute(
          'via' in command ? { ...command, via } : command,
          operator ? { kind: 'operator', source: via } : { kind: 'device' },
        ),
      };
    } catch (error) {
      return {
        ok: false,
        code: error instanceof AutonomyRefusal ? error.code : 'unavailable',
        message:
          error instanceof AutonomyRefusal || error instanceof SessionError
            ? error.message
            : 'The autonomy level could not be updated on this computer.',
      };
    }
  };
  const close = await listenForDeviceRequests(
    autonomyEndpoint(computerId),
    autonomyFrameLimit,
    reply,
  );
  return async () => {
    rmSync(file, { force: true });
    await close();
  };
}
