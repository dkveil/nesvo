import { createHash } from 'node:crypto';
import { lstatSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import {
  autonomyClientRequestSchema,
  configurationGrantSchema,
  type AutonomyClientReply,
  type ComputerAutonomyInput,
  type ComputerAutonomyResult,
} from '@nesvo/contracts';
import { listenForDeviceRequests } from '../external-inbox';
import { SessionError } from '../sessions/session-error';
import { AutonomyRefusal, type AutonomyActor } from './service';

export const autonomyFrameLimit = 32 * 1024;
export const operatorKeyFile = 'autonomy-operator.json';
export const operatorProofFolder = 'autonomy-operator-proofs';
const operatorProofLifetimeMs = 60_000;

export const operatorProofFile = (directory: string, proof: string) =>
  join(
    directory,
    operatorProofFolder,
    createHash('sha256').update(proof).digest('hex'),
  );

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
  const file = join(directory, operatorKeyFile);
  writeFileSync(file, JSON.stringify({ computerId }), { mode: 0o600 });
  const consumeProof = (proof: string) => {
    const path = operatorProofFile(directory, proof);
    try {
      const info = lstatSync(path);
      rmSync(path, { force: true });
      return (
        info.isFile() && Date.now() - info.mtimeMs < operatorProofLifetimeMs
      );
    } catch {
      return false;
    }
  };
  const device = database.prepare(
    'SELECT grants FROM configuration_devices WHERE token_hash = ?',
  );
  const grantsOf = (token: string) => {
    const row = token.startsWith(`${computerId}.`)
      ? device.get(digest(token).toString('hex'))
      : undefined;
    const grants = z
      .array(configurationGrantSchema)
      .safeParse(row ? JSON.parse(String(row.grants)) : null);
    return grants.success ? grants.data.filter(grant => grant.global) : null;
  };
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
      credential.kind === 'operator' && consumeProof(credential.proof);
    const grants =
      credential.kind === 'device' ? grantsOf(credential.token) : null;
    const reads = !!grants?.some(
      grant =>
        (grant.area === 'settings' || grant.area === 'authority') &&
        grant.verbs.includes('read'),
    );
    if (!operator && !reads)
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
          operator
            ? { kind: 'operator', source: via }
            : {
                kind: 'device',
                mayLower: !!grants?.some(
                  grant =>
                    grant.area === 'authority' && grant.verbs.includes('apply'),
                ),
              },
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
