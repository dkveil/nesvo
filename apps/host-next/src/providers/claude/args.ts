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

export const turnArgs = (input: {
  threadId: string;
  resume: boolean;
  model: string;
  effort: string | null;
}) => [
  '--print',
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
