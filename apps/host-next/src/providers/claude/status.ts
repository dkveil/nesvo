import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import type {
  ModelCatalog,
  ModelOption,
  ProviderStatus,
} from '@nesvo/contracts-next';
import { HostRequestError } from '@nesvo/contracts-next';
import { z } from 'zod';
import {
  resolveExecutable,
  spawnProvider,
  terminate,
  type Executable,
} from '../executable.ts';
import { probe, readJsonLines, VERSION_PATTERN } from '../process-io.ts';
import { errorText } from '../redact.ts';
import { helpDefaultEffort, helpEfforts, metadataArgs } from './args.ts';

const AuthStatus = z.object({ loggedIn: z.boolean() }).loose();

const ReportedModel = z
  .object({
    value: z.string().min(1).max(200),
    displayName: z.string().max(200).optional(),
    resolvedModel: z.string().max(200).optional(),
    defaultEffort: z.string().max(64).nullable().optional(),
    supportsEffort: z.boolean().optional(),
    supportedEffortLevels: z.array(z.string().min(1).max(64)).optional(),
  })
  .loose();

const InitializeResponse = z
  .object({ models: z.array(ReportedModel).min(1) })
  .loose();

const ControlResponse = z.object({
  type: z.literal('control_response'),
  response: z
    .object({
      subtype: z.string(),
      request_id: z.string(),
      response: z.unknown().optional(),
      error: z.string().optional(),
    })
    .loose(),
});

export const claudeExecutable = (environment: NodeJS.ProcessEnv) =>
  resolveExecutable(
    'claude',
    environment.NESVO_NEXT_CLAUDE_EXECUTABLE,
    environment,
  );

const status = (
  partial: Omit<ProviderStatus, 'provider' | 'checkedAt'>,
): ProviderStatus => ({
  provider: 'claude',
  checkedAt: new Date().toISOString(),
  ...partial,
});

export type ClaudeInspection = { status: ProviderStatus; help: string };

export const inspectClaude = async (
  environment: NodeJS.ProcessEnv,
): Promise<ClaudeInspection> => {
  const executable = claudeExecutable(environment);
  if (!executable)
    return {
      help: '',
      status: status({
        state: 'not-installed',
        installed: false,
        version: null,
        signedIn: null,
        detail:
          'Install the Claude Code CLI, then sign in with claude auth login. Restart Nesvo Next if PATH changed.',
      }),
    };
  const cwd = tmpdir();
  let version: string | null = null;
  try {
    const [versionResult, help, auth] = await Promise.all([
      probe(executable, ['--version'], environment, cwd),
      probe(executable, ['--help'], environment, cwd),
      probe(executable, ['auth', 'status', '--json'], environment, cwd),
    ]);
    version =
      versionResult.code === 0
        ? (versionResult.stdout.match(VERSION_PATTERN)?.[0] ?? null)
        : null;
    if (!version)
      return {
        help: '',
        status: status({
          state: 'unavailable',
          installed: true,
          version: null,
          signedIn: null,
          detail: 'Claude Code did not report a version. Update the CLI.',
        }),
      };
    let parsed: z.infer<typeof AuthStatus> | null = null;
    try {
      parsed = AuthStatus.parse(JSON.parse(auth.stdout));
    } catch {
      parsed = null;
    }
    if (!parsed)
      return {
        help: help.stdout,
        status: status({
          state: 'unavailable',
          installed: true,
          version,
          signedIn: null,
          detail:
            'Claude Code did not return a supported sign-in status. Update the CLI.',
        }),
      };
    if (!parsed.loggedIn)
      return {
        help: help.stdout,
        status: status({
          state: 'signed-out',
          installed: true,
          version,
          signedIn: false,
          detail:
            'Sign in with claude auth login, then refresh the provider status.',
        }),
      };
    return {
      help: help.stdout,
      status: status({
        state: 'ready',
        installed: true,
        version,
        signedIn: true,
        detail: null,
      }),
    };
  } catch (error) {
    return {
      help: '',
      status: status({
        state: 'unavailable',
        installed: true,
        version,
        signedIn: null,
        detail: `Claude Code could not be checked: ${errorText(error)}`,
      }),
    };
  }
};

const readInitialize = (
  executable: Executable,
  environment: NodeJS.ProcessEnv,
): Promise<z.infer<typeof InitializeResponse>> =>
  new Promise((resolve, reject) => {
    const child = spawnProvider(executable, metadataArgs(), {
      cwd: tmpdir(),
      environment,
    });
    const requestId = randomUUID();
    let settled = false;
    const finish = (
      error: Error | null,
      value?: z.infer<typeof InitializeResponse>,
    ) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      void terminate(child, 300);
      if (error) reject(error);
      else if (value) resolve(value);
    };
    const timer = setTimeout(
      () => finish(new Error('Claude Code did not report its models in time.')),
      15_000,
    );
    child.once('error', error => finish(error));
    child.once('close', () =>
      finish(new Error('Claude Code closed before it reported its models.')),
    );
    child.stderr.resume();
    readJsonLines(
      child,
      message => {
        const control = ControlResponse.safeParse(message);
        if (!control.success || control.data.response.request_id !== requestId)
          return;
        if (control.data.response.subtype !== 'success')
          return finish(
            new Error(
              control.data.response.error ??
                'Claude Code refused the model request.',
            ),
          );
        const parsed = InitializeResponse.safeParse(
          control.data.response.response,
        );
        if (!parsed.success)
          return finish(
            new Error('Claude Code reported models in an unsupported format.'),
          );
        finish(null, parsed.data);
      },
      reason => finish(new Error(reason)),
    );
    child.stdin.write(
      `${JSON.stringify({ type: 'control_request', request_id: requestId, request: { subtype: 'initialize', hooks: {}, sdkMcpServers: [] } })}\n`,
    );
  });

export const claudeCatalog = async (
  environment: NodeJS.ProcessEnv,
): Promise<{ catalog: Omit<ModelCatalog, 'modes'>; help: string }> => {
  const { status: current, help } = await inspectClaude(environment);
  const executable = claudeExecutable(environment);
  if (current.state !== 'ready' || !executable)
    throw new HostRequestError(
      'provider_unavailable',
      current.detail ?? 'Claude Code is not available.',
    );
  let reported: z.infer<typeof InitializeResponse>;
  try {
    reported = await readInitialize(executable, environment);
  } catch (error) {
    throw new HostRequestError('provider_unavailable', errorText(error));
  }
  const efforts = helpEfforts(help);
  const fallbackEffort = helpDefaultEffort(help);
  const seen = new Set<string>();
  const models: ModelOption[] = [];
  for (const model of reported.models) {
    if (seen.has(model.value)) continue;
    seen.add(model.value);
    const options =
      model.supportedEffortLevels ??
      (model.supportsEffort === false ? [] : efforts);
    const defaultEffort = [model.defaultEffort, fallbackEffort].find(
      (effort): effort is string =>
        typeof effort === 'string' && options.includes(effort),
    );
    models.push({
      id: model.value,
      label: model.displayName?.trim() || model.value,
      isDefault: model.value === 'default',
      efforts: options.map(id => ({ id, label: id })),
      defaultEffort: defaultEffort ?? null,
    });
  }
  const first = models[0];
  if (!first)
    throw new HostRequestError(
      'provider_unavailable',
      'Claude Code reported no models.',
    );
  if (!models.some(model => model.isDefault)) first.isDefault = true;
  const defaultModel = models.find(model => model.isDefault) ?? first;
  return {
    catalog: { provider: 'claude', models, defaultModel: defaultModel.id },
    help,
  };
};
