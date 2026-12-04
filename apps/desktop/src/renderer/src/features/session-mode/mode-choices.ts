import type { Provider, SessionMode } from '@nesvo/contracts';

export type ModeChoice = SessionMode | 'plan';

export const modeCycles: Record<Provider, readonly ModeChoice[]> = {
  'Claude Code': ['plan', 'supervised', 'accept-edits'],
  Codex: ['plan', 'read-only', 'supervised', 'full-access'],
};

export const MODE_ORDER: readonly ModeChoice[] = [
  'plan',
  'read-only',
  'supervised',
  'accept-edits',
  'auto',
  'full-access',
];

export const MODE_CYCLE_SHORTCUT = 'Shift Tab';

export const modeChoice = (mode: SessionMode, planFirst: boolean) =>
  planFirst ? 'plan' : mode;

export const creationMode = (choice: ModeChoice) =>
  choice === 'plan'
    ? { mode: 'read-only' as const, planFirst: true }
    : { mode: choice, planFirst: false };

export const offeredChoices = (
  modes: readonly SessionMode[],
  planAvailable: boolean,
): ModeChoice[] => [...(planAvailable ? (['plan'] as const) : []), ...modes];

export const cycleModeChoice = (
  provider: Provider,
  offered: readonly ModeChoice[],
  current: ModeChoice,
): ModeChoice => {
  const cycle = modeCycles[provider].filter(choice => offered.includes(choice));
  if (!cycle.length) return current;
  const index = cycle.indexOf(current);
  return cycle[(index + 1) % cycle.length] ?? current;
};

export const cycleAvailable = (
  provider: Provider,
  offered: readonly ModeChoice[],
  current: ModeChoice,
) => cycleModeChoice(provider, offered, current) !== current;
