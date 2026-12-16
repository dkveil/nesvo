import type { SessionMode } from '@nesvo/contracts-next';
import {
  CLAUDE_MODES,
  WITHHELD_TOOLS,
  usesHostPrompts,
  type ClaudeCapabilities,
} from './modes.ts';

export const READ_ONLY_TOOLS = 'Read,Glob,Grep';

const ISOLATION = [
  '--strict-mcp-config',
  '--mcp-config',
  '{"mcpServers":{}}',
  '--settings',
  '{"disableAllHooks":true}',
  '--setting-sources',
  'user',
];

export const metadataArgs = () => [
  '--print',
  '--input-format',
  'stream-json',
  '--output-format',
  'stream-json',
  '--verbose',
  '--no-session-persistence',
  '--permission-mode',
  'plan',
  '--permission-prompts',
  'none',
  '--tools',
  '',
  ...ISOLATION,
];

export type TurnArgsInput = {
  threadId: string;
  resume: boolean;
  model: string;
  effort: string | null;
  mode: SessionMode;
  capabilities: ClaudeCapabilities | null;
};

const permissionArgs = (input: TurnArgsInput) => {
  if (input.mode === 'read-only')
    return [
      '--input-format',
      'text',
      '--output-format',
      'stream-json',
      '--verbose',
      '--include-partial-messages',
      '--permission-mode',
      'plan',
      '--permission-prompts',
      'none',
      '--tools',
      READ_ONLY_TOOLS,
      '--allowedTools',
      READ_ONLY_TOOLS,
    ];
  const cliMode = input.capabilities?.cliModes[input.mode];
  if (!input.capabilities || !cliMode)
    throw new Error(
      'This Claude Code version does not offer the selected permission mode. Update the CLI or choose Plan.',
    );
  const hostPrompts = usesHostPrompts(input.mode, input.capabilities);
  return [
    '--input-format',
    hostPrompts ? 'stream-json' : 'text',
    '--output-format',
    'stream-json',
    '--verbose',
    '--include-partial-messages',
    '--permission-mode',
    cliMode,
    '--permission-prompts',
    ...(hostPrompts ? ['host', '--permission-prompt-tool', 'stdio'] : ['none']),
    '--tools',
    'default',
    '--allowedTools',
    CLAUDE_MODES[input.mode].allowed.join(','),
    '--disallowedTools',
    WITHHELD_TOOLS.join(','),
  ];
};

export const turnArgs = (input: TurnArgsInput) => [
  '--print',
  ...permissionArgs(input),
  ...ISOLATION,
  input.resume ? '--resume' : '--session-id',
  input.threadId,
  ...(input.model === 'default' ? [] : ['--model', input.model]),
  ...(input.effort ? ['--effort', input.effort] : []),
];

export const helpEfforts = (help: string): string[] => {
  const line = help.split('\n').find(entry => /--effort\b/.test(entry));
  const list = line?.match(/\(([^)]*)\)/)?.[1];
  if (!list) return [];
  return list
    .split(',')
    .map(entry => entry.replace(/["']/g, '').trim())
    .filter(entry => /^[a-z][a-z0-9-]{0,31}$/.test(entry));
};

export const helpDefaultEffort = (help: string): string | null => {
  const line = help.split('\n').find(entry => /--effort\b/.test(entry));
  return line?.match(/default:\s*["']?([a-z][a-z0-9-]*)/)?.[1] ?? null;
};
