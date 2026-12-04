import {
  claudeStatusSchema,
  providerProfileSchema,
  type ProviderProfile,
} from '@nesvo/contracts';
import type { ProviderState } from '@/entities/session';
import type { FixtureClock } from '../fixtures/fixture-clock';
import { createIdSequence, fixtureId } from '../fixtures/fixture-id';

export const SETTINGS_NAMESPACE = 7100;

export const settingsId = (index: number) =>
  fixtureId(SETTINGS_NAMESPACE, index);

export const settingsIds = (namespace: number) =>
  createIdSequence(SETTINGS_NAMESPACE + namespace);

export const settingsHash = (character: string) => character.repeat(64);

export const WORK_PROFILE_ID = settingsId(1);
export const CODEX_PROFILE_ID = settingsId(2);
export const RELEASE_SESSION_ID = settingsId(11);
export const NIGHTLY_AUTOMATION_ID = settingsId(12);

export const settingsProfiles: ProviderProfile[] = [
  providerProfileSchema.parse({
    id: WORK_PROFILE_ID,
    provider: 'Claude Code',
    label: 'Work account',
    configDirectory: '~/.claude-work',
  }),
  providerProfileSchema.parse({
    id: CODEX_PROFILE_ID,
    provider: 'Codex',
    label: 'Team workspace',
    configDirectory: '~/.codex-team',
  }),
];

export const readyClaudeStatus = (clock: FixtureClock) =>
  claudeStatusSchema.parse({
    status: 'ready',
    version: '2.4.1',
    detail: null,
    modelsCheckedAt: clock.minutesAgo(5),
    defaultModel: 'sonnet',
    models: [
      { id: 'sonnet', label: 'Sonnet' },
      { id: 'opus', label: 'Opus' },
      { id: 'haiku', label: 'Haiku' },
    ],
    modes: ['read-only', 'supervised', 'accept-edits', 'auto'],
  });

export const loadingProvider: ProviderState = {
  loading: true,
  error: '',
  status: null,
};

export const failedProvider = (error: string): ProviderState => ({
  loading: false,
  error,
  status: null,
});

export const claudeWithStatus = (
  status: 'unauthenticated' | 'missing' | 'error',
  detail: string | null = null,
): ProviderState => ({
  loading: false,
  error: '',
  status: claudeStatusSchema.parse({
    status,
    version: status === 'missing' ? null : '2.4.1',
    detail,
    models: [],
  }),
});
