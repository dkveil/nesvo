import type { ReasoningEffortOption } from '@nesvo/contracts';

const documentedVersion = '2.1.328';
const modelDefaults: Readonly<Record<string, string | null | undefined>> = {
  'claude-fable-5-2': 'medium',
  'claude-opus-5-5': 'medium',
  'claude-sonnet-5-5': 'medium',
  'claude-haiku-5-5': 'medium',
  'claude-fable-5-1': 'high',
  'claude-fable-5': 'high',
  'claude-opus-5': 'high',
  'claude-sonnet-5': 'high',
  'claude-opus-4-8': 'high',
  'claude-opus-4-7': 'xhigh',
  'claude-opus-4-6': 'high',
  'claude-sonnet-4-6': 'high',
  'claude-haiku-4-5-20251001': null,
};

const earlierDefaults: Readonly<Record<string, string | undefined>> = {
  'claude-opus-4-6': 'high',
  'claude-sonnet-4-6': 'high',
};

const effortOrder = ['low', 'medium', 'high', 'xhigh', 'max'];

export function claudeEffortDocumentedUnsupported(model: string) {
  return modelDefaults[model.replace(/\[1m\]$/, '')] === null;
}

function newerThanSnapshot(version: string) {
  const parts = /^(\d+)\.(\d+)\.(\d+)(?:-|$)/.exec(version);
  if (!parts) return false;
  const current = documentedVersion.split('.').map(Number);
  const firstDifference = parts
    .slice(1)
    .map(Number)
    .findIndex((part, index) => part !== current[index]);
  return (
    firstDifference >= 0 &&
    Number(parts[firstDifference + 1]) > current[firstDifference]!
  );
}

export function documentedClaudeEffort(version: string | null, model: string) {
  const release = version?.split('+')[0];
  const id = model.replace(/\[1m\]$/, '');
  if (release === documentedVersion) return modelDefaults[id];
  if (release === '2.1.117') return earlierDefaults[id];
  return undefined;
}

export function fallbackClaudeEffort(
  version: string | null,
  model: string,
  options: readonly ReasoningEffortOption[],
):
  | { defaultEffort: string; defaultEffortSource: 'documented' | 'assumed' }
  | undefined {
  const release = version?.split('+')[0];
  const documented = documentedClaudeEffort(version, model);
  const future = !!release && newerThanSnapshot(release);
  const id = model.replace(/\[1m\]$/, '');
  const expected =
    documented === undefined && future
      ? (modelDefaults[id] ?? 'high')
      : documented;
  if (!expected) return undefined;
  const offered = new Set(options.map(option => option.id));
  const defaultEffort = effortOrder
    .slice(0, effortOrder.indexOf(expected) + 1)
    .findLast(level => offered.has(level));
  return defaultEffort
    ? { defaultEffort, defaultEffortSource: future ? 'assumed' : 'documented' }
    : undefined;
}
