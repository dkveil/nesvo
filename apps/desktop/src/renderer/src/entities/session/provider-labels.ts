import {
  providerSchema,
  type Provider,
  type RuleEntryProvider,
} from '@nesvo/contracts';

export const providerLabels = {
  'Claude Code': 'Claude Code',
  Codex: 'Codex',
  claude: 'Claude Code',
  codex: 'Codex',
} satisfies Record<Provider | RuleEntryProvider, string>;

export const providerOptions = (
  providers: readonly Provider[] = providerSchema.options,
) =>
  providers.map(provider => ({
    value: provider,
    label: providerLabels[provider],
  }));
