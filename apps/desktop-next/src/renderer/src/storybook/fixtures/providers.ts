import type {
  HostHealth,
  ModelCatalog,
  ProviderId,
  ProviderStatus,
  SessionMode,
} from '@nesvo/contracts-next';
import { FIXTURE_NOW } from './time';

export const HEALTH: HostHealth = {
  status: 'ok',
  version: '0.0.1',
  schemaVersion: 2,
  dataDirectory: 'C:\\Users\\operator\\.nesvo-next',
  pid: 4242,
  startedAt: FIXTURE_NOW,
};

export const providerStatus = (
  provider: ProviderId,
  overrides: Partial<ProviderStatus> = {},
): ProviderStatus => ({
  provider,
  state: 'ready',
  installed: true,
  version: provider === 'claude' ? '2.4.1' : '0.98.0',
  signedIn: true,
  detail: null,
  checkedAt: FIXTURE_NOW,
  ...overrides,
});

export const PROVIDER_STATUSES: ProviderStatus[] = [
  providerStatus('claude'),
  providerStatus('codex'),
];

export const CLAUDE_MODES: SessionMode[] = [
  'read-only',
  'supervised',
  'accept-edits',
  'auto',
  'full-access',
];

export const CODEX_MODES: SessionMode[] = ['read-only', 'supervised'];

const EFFORTS = [
  { id: 'low', label: 'Low' },
  { id: 'medium', label: 'Medium' },
  { id: 'high', label: 'High' },
];

export const CLAUDE_CATALOG: ModelCatalog = {
  provider: 'claude',
  defaultModel: 'default',
  modes: CLAUDE_MODES,
  models: [
    {
      id: 'default',
      label: 'Opus',
      isDefault: true,
      efforts: [...EFFORTS, { id: 'max', label: 'Max' }],
      defaultEffort: 'high',
    },
    {
      id: 'sonnet',
      label: 'Sonnet',
      isDefault: false,
      efforts: EFFORTS,
      defaultEffort: null,
    },
    {
      id: 'haiku',
      label: 'Haiku',
      isDefault: false,
      efforts: [],
      defaultEffort: null,
    },
  ],
};

export const CODEX_CATALOG: ModelCatalog = {
  provider: 'codex',
  defaultModel: 'gpt-5.2-codex',
  modes: CODEX_MODES,
  models: [
    {
      id: 'gpt-5.2-codex',
      label: 'GPT-5.2 Codex',
      isDefault: true,
      efforts: EFFORTS,
      defaultEffort: 'medium',
    },
    {
      id: 'gpt-5.2',
      label: 'GPT-5.2',
      isDefault: false,
      efforts: EFFORTS,
      defaultEffort: 'medium',
    },
  ],
};

export const catalogFor = (provider: ProviderId) =>
  provider === 'claude' ? CLAUDE_CATALOG : CODEX_CATALOG;
