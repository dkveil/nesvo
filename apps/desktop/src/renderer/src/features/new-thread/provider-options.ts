import {
  providerModelMatches,
  type ClaudeStatus,
  type CodexStatus,
} from '@nesvo/contracts';

type Catalog = ClaudeStatus | CodexStatus;

export type ProviderOption = {
  id: string;
  label: string;
  resolvedId?: string;
  aliases?: string[] | undefined;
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

export function defaultModelEffort(
  catalog: Catalog | null | undefined,
  model: string,
) {
  const entry = catalog?.models.find(option =>
    providerModelMatches(option, model),
  );
  if (!entry) return undefined;
  if ('efforts' in entry) return entry.efforts?.defaultEffort;
  return entry.defaultEffort;
}
