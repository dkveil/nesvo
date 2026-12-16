import type { SessionMode } from '@nesvo/contracts-next';

const READ_TOOLS = ['Read', 'Glob', 'Grep'];
const WORK_TOOLS = [...READ_TOOLS, 'TodoWrite'];

export const CLAUDE_MODES = {
  'read-only': { cli: ['plan'], allowed: READ_TOOLS },
  supervised: { cli: ['manual', 'default'], allowed: READ_TOOLS },
  'accept-edits': { cli: ['acceptEdits'], allowed: WORK_TOOLS },
  auto: { cli: ['auto'], allowed: WORK_TOOLS },
  'full-access': { cli: ['bypassPermissions'], allowed: WORK_TOOLS },
} as const satisfies Record<
  SessionMode,
  { cli: readonly string[]; allowed: readonly string[] }
>;

const OPTIONAL_MODES = [
  'supervised',
  'accept-edits',
  'auto',
  'full-access',
] as const;

export const WITHHELD_TOOLS = [
  'EnterPlanMode',
  'ExitPlanMode',
  'AskUserQuestion',
];

export type ClaudeCapabilities = {
  modes: SessionMode[];
  cliModes: Partial<Record<SessionMode, string>>;
  hostPrompts: boolean;
};

export const permissionChoices = (
  help: string,
  flag = '--permission-mode',
): string[] => {
  const start = help.indexOf(flag);
  if (start < 0) return [];
  const rest = help.slice(start + flag.length);
  const end = rest.search(/\n {0,4}-/);
  const segment = end < 0 ? rest : rest.slice(0, end);
  const choices = /\(choices:([^)]*)\)/.exec(segment)?.[1] ?? '';
  return [...choices.matchAll(/"([^"]+)"/g)].flatMap(match =>
    match[1] ? [match[1]] : [],
  );
};

export const claudeCapabilities = (help: string): ClaudeCapabilities => {
  const choices = permissionChoices(help);
  const hostPrompts =
    help.includes('--permission-prompt-tool') &&
    permissionChoices(help, '--permission-prompts').includes('host');
  const cliModes: Partial<Record<SessionMode, string>> = {
    'read-only': 'plan',
  };
  const modes: SessionMode[] = ['read-only'];
  for (const mode of OPTIONAL_MODES) {
    const cli = CLAUDE_MODES[mode].cli.find(candidate =>
      choices.includes(candidate),
    );
    if (!cli || (mode === 'supervised' && !hostPrompts)) continue;
    cliModes[mode] = cli;
    modes.push(mode);
  }
  return { modes, cliModes, hostPrompts };
};

export const usesHostPrompts = (
  mode: SessionMode,
  capabilities: ClaudeCapabilities,
) => mode !== 'read-only' && mode !== 'full-access' && capabilities.hostPrompts;
