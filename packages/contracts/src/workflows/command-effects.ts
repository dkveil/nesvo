export const COMMAND_EFFECTS = ['read', 'local', 'remote'] as const;
export type CommandEffect = (typeof COMMAND_EFFECTS)[number];
export type CommandClass = CommandEffect | 'shell' | 'unclassified';

type Subcommands = Readonly<Record<CommandEffect, readonly string[]>>;

const GIT_SUBCOMMANDS = {
  read: [
    'status',
    'diff',
    'log',
    'show',
    'rev-parse',
    'rev-list',
    'ls-files',
    'ls-tree',
    'ls-remote',
    'describe',
    'blame',
    'shortlog',
    'cat-file',
    'merge-base',
    'name-rev',
    'grep',
    'for-each-ref',
    'show-ref',
    'diff-tree',
    'check-ignore',
    'version',
    'help',
    'branch --show-current',
    'branch --list',
    'tag --list',
    'remote -v',
    'remote get-url',
    'stash list',
    'worktree list',
    'config --get',
  ],
  local: [
    'add',
    'commit',
    'checkout',
    'switch',
    'restore',
    'reset',
    'merge',
    'rebase',
    'cherry-pick',
    'revert',
    'stash',
    'tag',
    'branch',
    'clean',
    'rm',
    'mv',
    'apply',
    'am',
    'init',
    'clone',
    'fetch',
    'pull',
    'config',
    'remote',
    'worktree',
    'submodule',
    'gc',
    'notes',
    'bisect',
    'reflog',
    'update-ref',
    'update-index',
    'symbolic-ref',
  ],
  remote: ['push', 'send-email'],
} as const satisfies Subcommands;

const GH_SUBCOMMANDS = {
  read: [
    'pr view',
    'pr list',
    'pr status',
    'pr checks',
    'pr diff',
    'issue view',
    'issue list',
    'issue status',
    'repo view',
    'repo list',
    'run view',
    'run list',
    'run watch',
    'workflow view',
    'workflow list',
    'release view',
    'release list',
    'label list',
    'search',
    'status',
    'auth status',
    'version',
    'help',
  ],
  local: [
    'pr checkout',
    'repo clone',
    'repo set-default',
    'run download',
    'release download',
    'auth',
  ],
  remote: ['pr', 'issue', 'repo', 'run', 'workflow', 'release', 'label'],
} as const satisfies Subcommands;

const TABLES: Readonly<Record<string, Subcommands>> = {
  git: GIT_SUBCOMMANDS,
  gh: GH_SUBCOMMANDS,
};
const TRANSFER_COMMANDS = ['curl', 'wget'];
const SHELL_COMMANDS = [
  'bash',
  'sh',
  'zsh',
  'dash',
  'ksh',
  'fish',
  'cmd',
  'powershell',
  'pwsh',
];
const GIT_VALUE_OPTIONS = [
  '-C',
  '-c',
  '--git-dir',
  '--work-tree',
  '--namespace',
];
const GH_API_METHOD = /^(?:-X(.*)|--method(?:=(.*))?)$/;
const GH_API_BODY = /^(?:-[fF]|--field|--raw-field|--input)/;
const GH_API_FLAGS = ['--paginate', '--include', '-i', '--silent', '--slurp'];
const GH_API_VALUE_FLAGS = ['--jq', '-q', '--template', '-t', '--cache'];
const EXECUTING_OPTIONS = [
  '--open-files-in-pager',
  '--ext-diff',
  '--textconv',
  '--output',
  '--exec',
  '--upload-pack',
];
const BARE_READ_ENTRIES = ['remote -v', 'branch --show-current'];
const EXE_SUFFIX = /[.]exe$/;
const SHORT_PAGER_OPTION = /^-[A-Za-z]*O/;
const SEVERITY: readonly CommandEffect[] = ['read', 'local', 'remote'];

export const commandName = (word: string) =>
  /[\\/]/.test(word) ? word : word.toLowerCase().replace(/\.exe$/, '');

const tableName = (word: string) =>
  word
    .slice(
      Math.max(
        word.lastIndexOf('/'),
        word.lastIndexOf(String.fromCharCode(92)),
      ) + 1,
    )
    .toLowerCase()
    .replace(EXE_SUFFIX, '');

const runsProgram = (argument: string) =>
  argument.startsWith('--')
    ? EXECUTING_OPTIONS.some(option =>
        option.startsWith(argument.split('=')[0]!),
      )
    : SHORT_PAGER_OPTION.test(argument);

const withoutGitOptions = (args: readonly string[]) => {
  let index = 0;
  while (args[index]?.startsWith('-'))
    index += GIT_VALUE_OPTIONS.includes(args[index]!) ? 2 : 1;
  return args.slice(index);
};

const subcommandArgs = (name: string, argv: readonly string[]) =>
  name === 'git' ? withoutGitOptions(argv.slice(1)) : argv.slice(1);

const longestMatch = (table: Subcommands, args: readonly string[]) => {
  let found: {
    effect: CommandEffect;
    length: number;
    entry: string;
  } | null = null;
  for (const effect of COMMAND_EFFECTS)
    for (const entry of table[effect]) {
      const entryWords = entry.split(' ');
      if (
        entryWords.length > (found?.length ?? 0) &&
        entryWords.every((word, index) => args[index] === word)
      )
        found = { effect, length: entryWords.length, entry };
    }
  return found;
};

function readGraphQuery(args: readonly string[]): boolean {
  if (args[0] !== 'graphql') return false;
  let query: string | null = null;
  for (let index = 1; index < args.length; index++) {
    const option = args[index];
    if (option === '--paginate' || option === '--slurp') continue;
    if (!['-f', '-F', '--raw-field', '--field'].includes(option ?? ''))
      return false;
    const field = /^([A-Za-z_][A-Za-z0-9_]*)=([\s\S]+)$/.exec(
      args[++index] ?? '',
    );
    if (!field || field[2]!.startsWith('@')) return false;
    if (field[1] === 'query') {
      if (query !== null) return false;
      query = field[2]!;
    } else if (!/^[A-Za-z0-9._:/-]+$/.test(field[2]!)) return false;
  }
  return (
    query !== null &&
    /^(?:query\b|\{)/.test(query.trim()) &&
    !/\b(?:mutation|subscription)\b/i.test(query)
  );
}

function ghApiEffect(args: readonly string[]): CommandEffect {
  if (readGraphQuery(args)) return 'read';
  let method: string | null = null;
  let body = false;
  let endpoint: string | null = null;
  for (let index = 0; index < args.length; index++) {
    const argument = args[index]!;
    const option = GH_API_METHOD.exec(argument);
    if (option) method = option[1] || option[2] || args[++index] || '';
    else if (GH_API_BODY.test(argument)) body = true;
    else if (!argument.startsWith('-')) endpoint ??= argument;
    else {
      const name = argument.split('=')[0]!;
      if (GH_API_VALUE_FLAGS.includes(name)) {
        if (!argument.includes('=')) index++;
      } else if (!GH_API_FLAGS.includes(name)) return 'remote';
    }
  }
  if (!endpoint || /^\/?graphql$/i.test(endpoint)) return 'remote';
  return (method ?? (body ? 'POST' : 'GET')).toUpperCase() === 'GET'
    ? 'read'
    : 'remote';
}

export function classifyCommand(argv: readonly string[]): CommandClass {
  const name = tableName(argv[0] ?? '');
  if (SHELL_COMMANDS.includes(name)) return 'shell';
  if (TRANSFER_COMMANDS.includes(name)) return 'remote';
  const table = TABLES[name];
  if (!table) return 'unclassified';
  const args = subcommandArgs(name, argv);
  if (name === 'gh' && args[0] === 'api') return ghApiEffect(args.slice(1));
  const matched = longestMatch(table, args);
  if (matched?.effect !== 'read') return matched?.effect ?? 'unclassified';
  const rest = args.slice(matched.length);
  const optionEntry = matched.entry.split(' ').some(word => word[0] === '-');
  return args.some(runsProgram) ||
    (BARE_READ_ENTRIES.includes(matched.entry) && rest.length > 0) ||
    (optionEntry && rest.some(argument => argument[0] === '-'))
    ? 'local'
    : 'read';
}

export function classifyCommandPrefix(prefix: readonly string[]): CommandClass {
  const name = tableName(prefix[0] ?? '');
  if (SHELL_COMMANDS.includes(name)) return 'shell';
  if (TRANSFER_COMMANDS.includes(name)) return 'remote';
  const table = TABLES[name];
  if (!table) return 'unclassified';
  const args = subcommandArgs(name, prefix);
  if (
    name === 'gh' &&
    args.length === 3 &&
    args[0] === 'api' &&
    args[1] === 'graphql' &&
    args[2] === '-f'
  )
    return 'read';
  if (name === 'gh' && args[0] === 'api')
    return args.some(argument => GH_API_METHOD.test(argument))
      ? ghApiEffect([...args.slice(1), 'endpoint'])
      : 'remote';
  const covered = COMMAND_EFFECTS.filter(effect =>
    table[effect].some(entry => {
      const entryWords = entry.split(' ');
      return (
        entryWords.length > args.length &&
        args.every((word, index) => entryWords[index] === word)
      );
    }),
  );
  const matched = longestMatch(table, args)?.effect;
  const effects = matched ? [...covered, matched] : covered;
  return (
    SEVERITY.findLast(effect => effects.includes(effect)) ?? 'unclassified'
  );
}

const tableCommand =
  /\b(git|gh|curl|wget)(?:\.exe)?\b((?:[^;&|\r\n)`'"]|'[^'\r\n]*'|"[^"\r\n]*")*)/gi;
const scriptWords = (text: string) =>
  [...text.matchAll(/'([^']*)'|"([^"]*)"|([^\s'"]+)/g)].map(
    match => match[1] ?? match[2] ?? match[3]!,
  );

export const scriptCommands = (script: string): string[][] =>
  [...script.matchAll(tableCommand)].map(([, name, rest = '']) => [
    name!,
    ...scriptWords(rest),
  ]);

export const hasRemoteCommand = (script: string) =>
  scriptCommands(script).some(argv => classifyCommand(argv) === 'remote');

export const COMMAND_PREFIX_PATTERN =
  /^[A-Za-z0-9_./:=@+-]+(?: [A-Za-z0-9_./:=@+-]+){0,7}$/;

export const commandPrefixWords = (prefix: string) => prefix.split(' ');

export const commandClassLabels: Readonly<Record<CommandClass, string>> = {
  read: 'reads only',
  local: 'can change files or Git state on this computer',
  remote: 'can change state outside this computer',
  shell: 'runs any shell line, including operators and redirection',
  unclassified: 'is not classified by Nesvo',
};

export const lowersGuard = (effect: CommandClass) =>
  effect === 'local' || effect === 'remote' || effect === 'shell';
