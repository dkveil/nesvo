import type { Provider, RuleEntryProvider } from '@nesvo/contracts';

export const providerLabels = {
  'Claude Code': 'Claude Code',
  Codex: 'Codex',
  claude: 'Claude Code',
  codex: 'Codex',
} satisfies Record<Provider | RuleEntryProvider, string>;
