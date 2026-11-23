import {
  providerModelMatches,
  type ClaudeStatus,
  type CodexStatus,
  type ReasoningEffortOption,
} from '@nesvo/contracts';
import { effortLabel } from '@/entities/session';

type Catalog = ClaudeStatus | CodexStatus;

export type ProviderOption = {
  id: string;
  label: string;
  resolvedId?: string;
  aliases?: string[] | undefined;
  assumed?: boolean;
};

export function providerOptions(
  options: ProviderOption[],
  defaultValue: string,
  resolvedId?: string,
): ProviderOption[] {
  const choices = options.filter(option => option.id !== defaultValue);
  if (!choices.some(option => option.id === resolvedId))
    return [{ id: defaultValue, label: 'Provider default' }, ...choices];
  return choices.map(option =>
    option.id === resolvedId
      ? { ...option, id: defaultValue, resolvedId: option.id }
      : option,
  );
}

export function providerModels(catalog?: Catalog | null) {
  return providerOptions(
    catalog?.models ?? [],
    'default',
    catalog?.defaultModel,
  ).sort((a, b) => Number(b.id === 'default') - Number(a.id === 'default'));
}

export function selectedOption(options: ProviderOption[], value: string) {
  return options.find(
    option =>
      providerModelMatches(option, value) || option.resolvedId === value,
  );
}

export function providerEffortOptions(
  catalog: Catalog | null | undefined,
  model: string,
  levels: readonly ReasoningEffortOption[],
): ProviderOption[] {
  const entry = catalog?.models.find(option =>
    providerModelMatches(option, model),
  );
  const defaultEffort =
    entry &&
    ('efforts' in entry ? entry.efforts?.defaultEffort : entry.defaultEffort);
  const assumed =
    !!entry &&
    'defaultEffortSource' in entry &&
    entry.defaultEffortSource === 'assumed';
  return levels.map(({ id }) =>
    id === defaultEffort
      ? { id: '', label: effortLabel(id), resolvedId: id, assumed }
      : { id, label: effortLabel(id) },
  );
}
