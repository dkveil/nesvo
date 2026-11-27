import { createHash, randomUUID } from 'node:crypto';
import {
  mkdir,
  open,
  readFile,
  realpath,
  rename,
  writeFile,
} from 'node:fs/promises';
import { dirname, join } from 'node:path';
import {
  externalTaskAdapterSchema,
  type DirectCommand,
} from '@nesvo/contracts';
import {
  inspectDirectCommand,
  runDirectCommand,
} from '../process/direct-command';
import { redactLogMessage } from '../log-redaction';

const hash = (value: string) =>
  createHash('sha256').update(value).digest('hex');
const filename = (root: string, name: string) => {
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(name))
    throw Error('Invalid adapter name.');
  return join(root, name + '.json');
};
const readBounded = async (path: string) => {
  const file = await open(path, 'r');
  try {
    if (!(await file.stat()).isFile()) throw Error('Expected an adapter file.');
    const bytes = Buffer.alloc(65537);
    const { bytesRead } = await file.read(bytes, 0, bytes.length, 0);
    if (bytesRead === bytes.length) throw Error('Adapter file exceeds 64 KiB.');
    return bytes.toString('utf8', 0, bytesRead);
  } finally {
    await file.close();
  }
};
export async function inspectExternalAdapter(
  root: string,
  name: string,
  signal: AbortSignal,
) {
  const path = filename(root, name);
  if (dirname(await realpath(path)) !== (await realpath(root)))
    throw Error('Adapter is outside the configuration directory.');
  const document = await readBounded(path);
  const adapter = externalTaskAdapterSchema.parse(JSON.parse(document));
  const commands = new Map<string, DirectCommand>();
  for (const key of [
    'start',
    'wait',
    'status',
    'cancel',
    'question',
    'result',
    'markUnattended',
  ] as const) {
    const command = adapter[key];
    if (command) commands.set(key, command);
  }
  for (const [action, command] of Object.entries(adapter.answers))
    commands.set('answer:' + action, command);
  const pins = new Map<string, string>();
  for (const [operation, command] of commands) {
    const checked = await inspectDirectCommand(
      command,
      root,
      operation,
      name,
      signal,
    );
    pins.set(operation, checked.fingerprint);
  }
  const digest = hash(JSON.stringify([hash(document), [...pins]]));
  return { adapter, digest, documentHash: hash(document), commands, pins };
}
export async function approveExternalAdapter(
  root: string,
  name: string,
  expected: string,
  signal: AbortSignal,
) {
  const reviewed = await inspectExternalAdapter(root, name, signal);
  if (reviewed.digest !== expected)
    throw Error('The reviewed adapter changed.');
  const folder = join(root, 'approvals');
  await mkdir(folder, { recursive: true, mode: 0o700 });
  const file = filename(folder, name);
  const temporary = file + '.' + randomUUID();
  await writeFile(temporary, expected, { mode: 0o600, flag: 'wx' });
  await rename(temporary, file);
}
export async function loadExternalAdapter(
  root: string,
  name: string,
  signal: AbortSignal,
  diagnostic?: (operation: string, code: number | null, stderr: string) => void,
) {
  const reviewed = await inspectExternalAdapter(root, name, signal);
  const expected = await readFile(
    filename(join(root, 'approvals'), name),
    'utf8',
  ).catch(() => '');
  if (expected !== reviewed.digest)
    throw Error(
      'Review and approve this exact adapter definition and its executables.',
    );
  const invoke = async (
    operation: string,
    inputs: Record<string, string>,
    signal: AbortSignal,
    human = false,
  ) => {
    const command = reviewed.commands.get(operation);
    if (!command)
      throw Error('The adapter does not implement ' + operation + '.');
    const verified = await inspectDirectCommand(
      command,
      root,
      operation,
      name,
      signal,
    );
    if (
      verified.fingerprint !== reviewed.pins.get(operation) ||
      (await readFile(filename(join(root, 'approvals'), name), 'utf8').catch(
        () => '',
      )) !== reviewed.digest ||
      hash(await readBounded(filename(root, name))) !== reviewed.documentHash
    )
      throw Error(
        'Adapter approval changed. Review the adapter before continuing.',
      );
    const result = await runDirectCommand(
      command,
      verified,
      inputs,
      signal,
      undefined,
      { NESVO_INVOCATION_SOURCE: human ? 'operator' : 'unattended' },
      new Set(Object.keys(inputs).map(name => '<' + name + '>')),
    );
    diagnostic?.(
      operation,
      result.code,
      redactLogMessage(result.stderr).slice(0, 1000),
    );
    if (result.code !== 0 || result.timedOut || result.outputTruncated)
      throw Error(
        redactLogMessage(
          operation + ' exited ' + String(result.code) + ': ' + result.stderr,
        ).slice(0, 1000),
      );
    if (!result.stdout.trim()) return {};
    try {
      return JSON.parse(result.stdout) as unknown;
    } catch {
      throw Error('Adapter ' + operation + ' returned invalid JSON.');
    }
  };
  return { ...reviewed, invoke };
}
