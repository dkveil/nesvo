import { tmpdir } from 'node:os';
import type {
  ModelCatalog,
  ModelOption,
  ProviderStatus,
} from '@nesvo/contracts-next';
import { HostRequestError } from '@nesvo/contracts-next';
import { z } from 'zod';
import { resolveExecutable } from '../executable.ts';
import { VERSION_PATTERN } from '../process-io.ts';
import { errorText } from '../redact.ts';
import { initializePeer, openPeer, type CodexPeer } from './rpc.ts';

const Account = z.object({
  account: z.union([z.null(), z.object({ type: z.string() }).loose()]),
});

const ListedModel = z
  .object({
    model: z.string().min(1).max(200),
    displayName: z.string().max(200).optional(),
    hidden: z.boolean().optional(),
    isDefault: z.boolean().optional(),
    supportedReasoningEfforts: z
      .array(
        z
          .object({
            reasoningEffort: z.string().min(1).max(64),
            description: z.string().optional(),
          })
          .loose(),
      )
      .nullable()
      .optional(),
    defaultReasoningEffort: z.string().max(64).nullable().optional(),
  })
  .loose();
const ModelPage = z
  .object({
    data: z.array(ListedModel),
    nextCursor: z.string().nullable().optional(),
  })
  .loose();

const ACCOUNT_TYPES = new Set(['chatgpt', 'apiKey', 'amazonBedrock']);

export const codexExecutable = (environment: NodeJS.ProcessEnv) =>
  resolveExecutable(
    'codex',
    environment.NESVO_NEXT_CODEX_EXECUTABLE,
    environment,
  );

const status = (
  partial: Omit<ProviderStatus, 'provider' | 'checkedAt'>,
): ProviderStatus => ({
  provider: 'codex',
  checkedAt: new Date().toISOString(),
  ...partial,
});

const withPeer = async <T>(
  environment: NodeJS.ProcessEnv,
  work: (peer: CodexPeer, version: string | null) => Promise<T>,
) => {
  const executable = codexExecutable(environment);
  if (!executable) return null;
  const peer = openPeer(executable, environment, tmpdir(), () => {});
  try {
    const userAgent = await initializePeer(peer);
    return await work(peer, userAgent.match(VERSION_PATTERN)?.[0] ?? null);
  } finally {
    await peer.close();
  }
};

const readStatus = async (
  peer: CodexPeer,
  version: string | null,
): Promise<ProviderStatus> => {
  if (!version)
    return status({
      state: 'unavailable',
      installed: true,
      version: null,
      signedIn: null,
      detail:
        'Codex did not report a supported app-server version. Update Codex.',
    });
  const account = Account.safeParse(
    await peer.request('account/read', { refreshToken: false }),
  );
  if (!account.success)
    return status({
      state: 'unavailable',
      installed: true,
      version,
      signedIn: null,
      detail: 'Codex sign-in could not be verified.',
    });
  if (account.data.account === null)
    return status({
      state: 'signed-out',
      installed: true,
      version,
      signedIn: false,
      detail: 'Sign in with codex login, then refresh the provider status.',
    });
  if (!ACCOUNT_TYPES.has(account.data.account.type))
    return status({
      state: 'unavailable',
      installed: true,
      version,
      signedIn: null,
      detail: 'Codex sign-in could not be verified.',
    });
  return status({
    state: 'ready',
    installed: true,
    version,
    signedIn: true,
    detail: null,
  });
};

const NOT_INSTALLED = () =>
  status({
    state: 'not-installed',
    installed: false,
    version: null,
    signedIn: null,
    detail:
      'Install the Codex CLI, then sign in with codex login. Restart Nesvo Next if PATH changed.',
  });

export const inspectCodex = async (
  environment: NodeJS.ProcessEnv,
): Promise<ProviderStatus> => {
  try {
    return (await withPeer(environment, readStatus)) ?? NOT_INSTALLED();
  } catch (error) {
    return status({
      state: 'unavailable',
      installed: true,
      version: null,
      signedIn: null,
      detail: `Codex could not be checked: ${errorText(error)}`,
    });
  }
};

const listModels = async (peer: CodexPeer): Promise<ModelOption[]> => {
  const models: ModelOption[] = [];
  const cursors = new Set<string>();
  let cursor: string | null = null;
  for (let page = 0; page < 20; page += 1) {
    const listed = ModelPage.parse(
      await peer.request('model/list', {
        limit: 100,
        includeHidden: false,
        ...(cursor ? { cursor } : {}),
      }),
    );
    for (const entry of listed.data) {
      if (entry.hidden === true && entry.isDefault !== true) continue;
      if (models.some(model => model.id === entry.model)) continue;
      const efforts = (entry.supportedReasoningEfforts ?? []).map(
        option => option.reasoningEffort,
      );
      models.push({
        id: entry.model,
        label: entry.displayName?.trim() || entry.model,
        isDefault: entry.isDefault === true,
        efforts: efforts.map(id => ({ id, label: id })),
        defaultEffort:
          entry.defaultReasoningEffort &&
          efforts.includes(entry.defaultReasoningEffort)
            ? entry.defaultReasoningEffort
            : null,
      });
    }
    const next = listed.nextCursor ?? null;
    if (next === null) return models;
    if (!next || cursors.has(next))
      throw new Error('Codex returned an invalid model list cursor.');
    cursors.add(next);
    cursor = next;
  }
  throw new Error('Codex returned too many model list pages.');
};

export const codexCatalog = async (
  environment: NodeJS.ProcessEnv,
): Promise<Omit<ModelCatalog, 'modes'>> => {
  let result: { current: ProviderStatus; models: ModelOption[] } | null;
  try {
    result = await withPeer(environment, async (peer, version) => {
      const current = await readStatus(peer, version);
      return {
        current,
        models: current.state === 'ready' ? await listModels(peer) : [],
      };
    });
  } catch (error) {
    throw new HostRequestError(
      'provider_unavailable',
      `Codex could not report its models: ${errorText(error)}`,
    );
  }
  if (!result)
    throw new HostRequestError(
      'provider_unavailable',
      NOT_INSTALLED().detail ?? 'Codex is not installed.',
    );
  if (result.current.state !== 'ready')
    throw new HostRequestError(
      'provider_unavailable',
      result.current.detail ?? 'Codex is not available.',
    );
  const models = result.models;
  const defaults = models.filter(model => model.isDefault);
  if (defaults.length !== 1)
    for (const model of models) model.isDefault = false;
  const first = models[0];
  if (!first)
    throw new HostRequestError(
      'provider_unavailable',
      'Codex reported no models.',
    );
  if (!models.some(model => model.isDefault)) first.isDefault = true;
  const defaultModel = models.find(model => model.isDefault) ?? first;
  return { provider: 'codex', models, defaultModel: defaultModel.id };
};
