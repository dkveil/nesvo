import { z } from 'zod';
import type { ProviderId } from './providers.ts';

export const SessionMode = z.enum([
  'read-only',
  'supervised',
  'accept-edits',
  'auto',
  'full-access',
]);
export type SessionMode = z.infer<typeof SessionMode>;

export const DEFAULT_SESSION_MODE: SessionMode = 'read-only';

const LABELS: Record<SessionMode, string> = {
  'read-only': 'Read-only',
  supervised: 'Workspace edits',
  'accept-edits': 'Accept edits',
  auto: 'Auto',
  'full-access': 'Full access',
};

const CLAUDE_LABELS: Partial<Record<SessionMode, string>> = {
  'read-only': 'Plan',
  supervised: 'Supervised',
};

const DESCRIPTIONS: Record<SessionMode, string> = {
  'read-only': 'Reads and searches files, proposes changes as text.',
  supervised: 'Edits files in this folder. Asks before commands.',
  'accept-edits':
    'Edits files without asking. Asks before commands and other actions.',
  auto: "Lets the agent's own review approve routine actions; refused actions stay visible.",
  'full-access':
    'Runs commands and edits with your account’s access to files and the network.',
};

const CLAUDE_DESCRIPTIONS: Partial<Record<SessionMode, string>> = {
  supervised: 'Asks before edits, commands and other actions.',
};

export const modeLabel = (provider: ProviderId, mode: SessionMode) =>
  (provider === 'claude' ? CLAUDE_LABELS[mode] : undefined) ?? LABELS[mode];

export const modeDescription = (provider: ProviderId, mode: SessionMode) =>
  (provider === 'claude' ? CLAUDE_DESCRIPTIONS[mode] : undefined) ??
  DESCRIPTIONS[mode];

export const isWritableMode = (mode: SessionMode) => mode !== 'read-only';

export const FULL_ACCESS_WARNING =
  'Full access: the agent runs commands and edits files with your account’s access to files and the network, without asking.';
