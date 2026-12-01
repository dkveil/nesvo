import {
  repositoryTrustSettingsSchema,
  type RepositoryTrustSettings,
} from '@nesvo/contracts';
import type { ScenarioContext } from '../scenario';
import { localComputer } from '../fixtures/computers';
import { settingsHash, settingsIds } from './settings-fixtures';

const LOCAL_INSTANCE_ID = localComputer().instanceId;

export const trustRules = (context: ScenarioContext) => {
  const id = settingsIds(1);
  return [
    {
      id: id(),
      kind: 'pattern',
      pattern: 'github.com/atlas-labs/*',
      createdAt: context.clock.daysAgo(14),
      revokedAt: null,
    },
    {
      id: id(),
      kind: 'repository',
      gitDirectory: '/Users/dev/projects/atlas-api/.git',
      remote: 'github.com/atlas-labs/atlas-api',
      createdAt: context.clock.daysAgo(6),
      revokedAt: null,
    },
    {
      id: id(),
      kind: 'repository',
      gitDirectory: '/Users/dev/scratch/prototype/.git',
      remote: null,
      createdAt: context.clock.daysAgo(2),
      revokedAt: null,
    },
  ];
};

export const trustHistory = (context: ScenarioContext) => {
  const id = settingsIds(2);
  const entry = (
    action: string,
    target: string,
    hours: number,
    provider: string | null = null,
  ) => ({
    id: id(),
    hostId: LOCAL_INSTANCE_ID,
    actor: 'operator',
    action,
    target,
    ruleId: null,
    sessionId: null,
    provider,
    fingerprint: provider ? settingsHash('c') : null,
    at: context.clock.hoursAgo(hours),
  });
  return [
    entry('approve', 'github.com/atlas-labs/atlas-api', 2, 'Claude Code'),
    entry('defer', 'github.com/atlas-labs/payments', 5, 'Codex'),
    entry('revoke', 'git.example.com/legacy/*', 26),
    entry('add-pattern', 'github.com/atlas-labs/*', 330),
  ];
};

export const repositoryTrust = (
  context: ScenarioContext,
  { rules = true, history = true } = {},
): RepositoryTrustSettings =>
  repositoryTrustSettingsSchema.parse({
    rules: rules ? trustRules(context) : [],
    history: history ? trustHistory(context) : [],
  });
