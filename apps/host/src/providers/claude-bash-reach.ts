import { basename, posix } from 'node:path';
import { unverifiableGit } from './claude-bash-rule';

type ShellWord = {
  raw: string;
  text: string;
  dynamic: boolean;
  tilde: boolean;
};
type ShellRedirect = { operator: string; target: ShellWord | null };
type ShellCommand = {
  words: ShellWord[];
  redirects: ShellRedirect[];
  separator: string;
};
type ShellScan = {
  commands: ShellCommand[];
  substitutions: string[];
  opaque: boolean;
  heredoc: boolean;
  grouped: boolean;
};
type DenyTarget = { program: string | null; stems: string[] };

const MAX_COMMAND_LENGTH = 8192;
const MAX_NESTING_DEPTH = 4;
const NEUTRAL_VALUE = 'nesvo-value';

const separators = ['&&', '||', '|&', ';;', '|', ';', '&', '\n'];
const redirection = /^(?:&>>|&>|>>|>&|<<<|<<-|<<|<>|<&|>\||>|<)/;
const keywords = new Set([
  '!',
  '{',
  '}',
  'if',
  'then',
  'else',
  'elif',
  'fi',
  'do',
  'done',
  'while',
  'until',
]);
const headers = new Set([
  'for',
  'case',
  'esac',
  'select',
  'function',
  'in',
  '[[',
  ']]',
]);
const shells = new Set([
  'sh',
  'ash',
  'bash',
  'zsh',
  'dash',
  'ksh',
  'mksh',
  'fish',
  'csh',
  'tcsh',
  'busybox',
  'cmd',
  'powershell',
  'pwsh',
]);
const textRunners = new Set([
  'source',
  '.',
  'xargs',
  'parallel',
  'alias',
  'unalias',
  'trap',
]);
const argvRunners = new Set([
  'env',
  'command',
  'builtin',
  'exec',
  'nohup',
  'nice',
  'ionice',
  'time',
  'timeout',
  'stdbuf',
  'setsid',
  'taskset',
  'chrt',
  'sudo',
  'doas',
  'su',
  'pkexec',
  'runas',
  'watch',
  'caffeinate',
  'unbuffer',
  'script',
  'flock',
  'chronic',
]);
const packageRunners = new Set([
  'npm',
  'pnpm',
  'yarn',
  'bun',
  'npx',
  'pnpx',
  'bunx',
  'deno',
]);
const routinePrograms = new Set([
  'ls',
  'cat',
  'head',
  'tail',
  'wc',
  'grep',
  'egrep',
  'fgrep',
  'find',
  'which',
  'echo',
  'printf',
  'pwd',
  'date',
  'jq',
  'yq',
  'uniq',
  'cut',
  'tr',
  'diff',
  'cmp',
  'comm',
  'file',
  'stat',
  'du',
  'df',
  'basename',
  'dirname',
  'realpath',
  'readlink',
  'test',
  '[',
  'true',
  'false',
  'sleep',
  'gh',
  'tree',
  'xxd',
  'od',
  'base64',
  'sha1sum',
  'sha256sum',
  'shasum',
  'md5sum',
  'uname',
  'whoami',
  'id',
  'hostname',
  'ps',
  'column',
  'paste',
  'nl',
  'rev',
  'seq',
]);
const bodyOpeners = new Set(['{', 'do', 'then']);
const plainAssignment = /^[A-Za-z_][A-Za-z0-9_]*=/;
const simpleVariable =
  /^"?\$(?:([A-Za-z_][A-Za-z0-9_]*)|\{([A-Za-z_][A-Za-z0-9_]*)\})"?$/;
const pathlessPrograms = new Set([
  'echo',
  'test',
  '[',
  'true',
  'false',
  'sleep',
  'which',
  'date',
  'seq',
  'basename',
  'dirname',
]);
const interpreters =
  /^(?:(?:node|nodejs|bun|deno|ruby|perl|python|pypy|php|lua|luajit|tclsh|rscript|tsx|ts-node)[\d.]*|osa[a-z]+)$/;
const standardInputPath = /^\/(?:dev\/(?:stdin|fd\/)|proc\/)/;
const informationFlag = /^(?:--version|--help)$/;
const githubGroups = new Set([
  'pr',
  'issue',
  'repo',
  'run',
  'workflow',
  'release',
  'label',
]);
const githubReads = new Set(['list', 'view', 'status', 'diff', 'checks']);
const githubApiFlags =
  /^(?:--jq|-q|--paginate|--slurp|--template|-t|--cache|--hostname|--include|-i|--silent|--verbose)(?:=|$)/;
const findActions = /^-(?:exec|execdir|ok|okdir|delete|fprint0?|fprintf|fls)$/;
const awkFamily = new Set(['awk', 'gawk', 'mawk', 'nawk']);
const inlineCode =
  /^(?:-[A-Za-z]*[ecrp]|--(?:eval|print|exec|command)(?:=|$)|-command$|-encodedcommand$|eval$)/i;
const shellScriptFlag = /^(?:-[A-Za-z]*c[A-Za-z]*|-command|\/c|\/k)$/i;
const findExecution = /^-(?:exec|execdir|ok|okdir)$/;
const assignment = /^([A-Za-z_][A-Za-z0-9_]*)(?:\[[^\]]*\])?\+?=/;
const influentialVariable =
  /^(?:PATH|IFS|ENV|BASH_ENV|CDPATH|PROMPT_COMMAND|SHELLOPTS|BASHOPTS|NODE_OPTIONS|RUBYOPT|PERL5OPT|PYTHONSTARTUP|(?:GIT|LD|DYLD|NPM_CONFIG|PYTHON)_\w*)$/i;

const commandName = (value: string) =>
  basename(value.replaceAll('\\', '/'))
    .toLowerCase()
    .replace(/\.(?:exe|cmd|bat|ps1|com)$/i, '');

function backtickEnd(source: string, start: number) {
  for (let index = start; index < source.length; index++) {
    if (source[index] === '\\') index++;
    else if (source[index] === '`') return index;
  }
  return -1;
}

function closing(source: string, start: number, open: string, close: string) {
  let depth = 1;
  let index = start;
  while (index < source.length) {
    const character = source[index]!;
    if (character === '\\') index += 2;
    else if (character === "'") {
      const end = source.indexOf("'", index + 1);
      if (end < 0) return -1;
      index = end + 1;
    } else if (character === '"') {
      index++;
      while (index < source.length && source[index] !== '"')
        index += source[index] === '\\' ? 2 : 1;
      if (index >= source.length) return -1;
      index++;
    } else if (character === '`') {
      const end = backtickEnd(source, index + 1);
      if (end < 0) return -1;
      index = end + 1;
    } else {
      if (character === open) depth++;
      else if (character === close && --depth === 0) return index;
      index++;
    }
  }
  return -1;
}

function expansion(
  source: string,
  index: number,
  scan: ShellScan,
  word: ShellWord,
): number {
  const next = source[index + 1] ?? '';
  if (next === '(') {
    word.dynamic = true;
    const arithmetic = source[index + 2] === '(';
    const end = closing(source, index + 2, '(', ')');
    if (end < 0) return -1;
    scan.substitutions.push(
      arithmetic
        ? source.slice(index + 3, end - 1)
        : source.slice(index + 2, end),
    );
    return end + 1;
  }
  if (next === '{') {
    word.dynamic = true;
    const end = closing(source, index + 2, '{', '}');
    if (end < 0) return -1;
    if (/`|\$\(/.test(source.slice(index + 2, end))) scan.opaque = true;
    return end + 1;
  }
  if (next === "'") {
    word.dynamic = true;
    const quoted = /(?:[^'\\]|\\.)*'/y;
    quoted.lastIndex = index + 2;
    return quoted.exec(source) ? quoted.lastIndex : -1;
  }
  const name = /^(?:[A-Za-z_][A-Za-z0-9_]*|\d|[@*#?$!-])/.exec(
    source.slice(index + 1),
  );
  if (!name) {
    word.text += '$';
    return index + 1;
  }
  word.dynamic = true;
  return index + 1 + name[0].length;
}

function scanShell(source: string): ShellScan | null {
  if (
    !source.trim() ||
    source.length > MAX_COMMAND_LENGTH ||
    /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(source)
  )
    return null;
  const scan: ShellScan = {
    commands: [],
    substitutions: [],
    opaque: false,
    heredoc: false,
    grouped: false,
  };
  let words: ShellWord[] = [];
  let redirects: ShellRedirect[] = [];
  let pending: string | null = null;
  let word: ShellWord | null = null;
  const current = (): ShellWord =>
    (word ??= { raw: '', text: '', dynamic: false, tilde: false });
  const finishWord = () => {
    if (!word) return;
    if (pending !== null) redirects.push({ operator: pending, target: word });
    else words.push(word);
    pending = null;
    word = null;
  };
  const finishCommand = (separator: string) => {
    finishWord();
    if (pending !== null) return false;
    if (words.length || redirects.length)
      scan.commands.push({ words, redirects, separator });
    words = [];
    redirects = [];
    return true;
  };
  let index = 0;
  while (index < source.length) {
    const character = source[index]!;
    const rest = source.slice(index);
    if (character === ' ' || character === '\t') {
      finishWord();
      index++;
      continue;
    }
    if (character === '#' && !word) {
      const end = source.indexOf('\n', index);
      index = end < 0 ? source.length : end;
      continue;
    }
    if (character === '\\' && source[index + 1] === '\n') {
      index += 2;
      continue;
    }
    if ((character === '<' || character === '>') && source[index + 1] === '(') {
      const end = closing(source, index + 2, '(', ')');
      if (end < 0) return null;
      scan.substitutions.push(source.slice(index + 2, end));
      const target = current();
      target.dynamic = true;
      target.raw += source.slice(index, end + 1);
      index = end + 1;
      continue;
    }
    const redirect =
      character === '<' || character === '>' || rest.startsWith('&>')
        ? redirection.exec(rest)?.[0]
        : undefined;
    if (redirect) {
      const descriptor = word as ShellWord | null;
      if (descriptor && /^\d+$/.test(descriptor.raw)) word = null;
      else finishWord();
      if (pending !== null) return null;
      if (redirect === '<<' || redirect === '<<-') scan.heredoc = true;
      index += redirect.length;
      const duplicate = redirect.endsWith('&')
        ? /^(?:\d+|-)/.exec(source.slice(index))?.[0]
        : undefined;
      if (duplicate) {
        redirects.push({ operator: redirect + duplicate, target: null });
        index += duplicate.length;
      } else pending = redirect;
      continue;
    }
    const separator = separators.find(item => rest.startsWith(item));
    if (separator || character === '(' || character === ')') {
      if (!separator || separator === ';;') scan.grouped = true;
      if (!finishCommand(separator ?? character)) return null;
      index += separator?.length ?? 1;
      continue;
    }
    const target = current();
    if (character === "'") {
      const end = source.indexOf("'", index + 1);
      if (end < 0) return null;
      target.text += source.slice(index + 1, end);
      target.raw += source.slice(index, end + 1);
      index = end + 1;
    } else if (character === '"') {
      let cursor = index + 1;
      while (cursor < source.length && source[cursor] !== '"') {
        const inner = source[cursor]!;
        if (inner === '\\') {
          const next = source[cursor + 1] ?? '';
          target.text += '$`"\\\n'.includes(next) ? next : '\\' + next;
          cursor += 2;
        } else if (inner === '`') {
          const end = backtickEnd(source, cursor + 1);
          if (end < 0) return null;
          scan.substitutions.push(
            source.slice(cursor + 1, end).replace(/\\([`$\\])/g, '$1'),
          );
          target.dynamic = true;
          cursor = end + 1;
        } else if (inner === '$') {
          const consumed = expansion(source, cursor, scan, target);
          if (consumed < 0) return null;
          cursor = consumed;
        } else {
          target.text += inner;
          cursor++;
        }
      }
      if (cursor >= source.length) return null;
      target.raw += source.slice(index, cursor + 1);
      index = cursor + 1;
    } else if (character === '`') {
      const end = backtickEnd(source, index + 1);
      if (end < 0) return null;
      scan.substitutions.push(
        source.slice(index + 1, end).replace(/\\([`$\\])/g, '$1'),
      );
      target.dynamic = true;
      target.raw += source.slice(index, end + 1);
      index = end + 1;
    } else if (character === '$') {
      const consumed = expansion(source, index, scan, target);
      if (consumed < 0) return null;
      target.raw += source.slice(index, consumed);
      index = consumed;
    } else if (character === '\\') {
      target.text += source[index + 1] ?? '';
      target.raw += source.slice(index, index + 2);
      index += 2;
    } else {
      if ('*?['.includes(character)) target.dynamic = true;
      if (character === '~' && !target.raw) target.tilde = true;
      if (
        character === '{' &&
        !target.raw &&
        index + 1 < source.length &&
        !' \t\n'.includes(source[index + 1]!)
      )
        target.dynamic = true;
      target.text += character;
      target.raw += character;
      index++;
    }
  }
  return finishCommand('') ? scan : null;
}

function effectiveWords(command: ShellCommand): ShellWord[] {
  let start = 0;
  while (start < command.words.length) {
    const candidate = command.words[start]!;
    if (assignment.test(candidate.raw)) start++;
    else if (!candidate.dynamic && keywords.has(candidate.text)) start++;
    else break;
  }
  const first = command.words[start];
  if (first && !first.dynamic && headers.has(first.text)) {
    const body = command.words.findIndex(
      (word, index) =>
        index > start && !word.dynamic && bodyOpeners.has(word.text),
    );
    return body < 0
      ? []
      : effectiveWords({ ...command, words: command.words.slice(body + 1) });
  }
  return command.words.slice(start);
}

function denyTarget(pattern: string): DenyTarget {
  const body = (
    pattern.startsWith('Bash(') && pattern.endsWith(')')
      ? pattern.slice(5, -1)
      : pattern
  )
    .replace(/:\*$/, ' *')
    .trim();
  const [first = '', ...rest] = body.split(/\s+/);
  const pieces = (value: string) =>
    value
      .split('*')
      .map(piece => piece.trim().toLowerCase())
      .filter(Boolean);
  if (!first || first.includes('*'))
    return { program: null, stems: pieces(body.replace(/\s+/g, '*')) };
  return { program: commandName(first), stems: rest.flatMap(pieces) };
}

const mentions = (text: string, program: string) =>
  new RegExp(
    `(?:^|[^A-Za-z0-9_-])${program.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\.exe)?(?:$|[^A-Za-z0-9_-])`,
    'i',
  ).test(text);

const readsUnnamedProgram = (
  args: readonly ShellWord[],
  redirects: readonly ShellRedirect[],
  piped: boolean,
) =>
  piped ||
  redirects.some(redirect => redirect.operator.startsWith('<')) ||
  args.some(
    arg =>
      arg.text === '-' || standardInputPath.test(posix.normalize(arg.text)),
  ) ||
  (args.every(arg => arg.text.startsWith('-')) &&
    !args.some(arg => informationFlag.test(arg.text)));

const containsStems = (text: string, stems: string[]) => {
  const lowered = text.toLowerCase();
  return stems.every(stem => lowered.includes(stem));
};

function reaches(
  scan: ShellScan,
  target: DenyTarget,
  depth: number,
  expandedScripts: boolean,
): boolean {
  if (scan.opaque || depth > MAX_NESTING_DEPTH) return true;
  for (const text of scan.substitutions) {
    const inner = scanShell(text);
    if (!inner || reaches(inner, target, depth + 1, false)) return true;
  }
  for (const [index, command] of scan.commands.entries()) {
    const words = effectiveWords(command);
    if (!words.length) continue;
    const [head, ...args] = words as [ShellWord, ...ShellWord[]];
    if (head.dynamic) return true;
    const name = commandName(head.text);
    const piped = scan.commands
      .slice(0, index)
      .some(entry => entry.separator === '|' || entry.separator === '|&');
    const argumentText = args.map(arg => arg.text).join(' ');
    const dynamicArgument = args.some(arg => arg.dynamic);
    if (target.program === null || name === target.program) {
      if (
        dynamicArgument ||
        containsStems(argumentText, target.stems) ||
        (name === 'git' &&
          unverifiableGit(['git', ...args.map(shellWord)].join(' ')))
      )
        return true;
      if (target.program !== null) continue;
    }
    if (
      interpreters.test(name) &&
      readsUnnamedProgram(args, command.redirects, piped)
    )
      return true;
    if (shells.has(name)) {
      const flag = args.findIndex(arg => shellScriptFlag.test(arg.text));
      const script = flag < 0 ? undefined : args[flag + 1];
      if (!script || script.dynamic) return true;
      const inner = scanShell(script.text);
      if (!inner || reaches(inner, target, depth + 1, false)) return true;
      continue;
    }
    if (name === 'eval') {
      if (dynamicArgument) return true;
      const inner = scanShell(argumentText);
      if (!inner || reaches(inner, target, depth + 1, false)) return true;
      continue;
    }
    if (textRunners.has(name)) return true;
    if (interpreters.test(name) && args.some(arg => inlineCode.test(arg.text)))
      return true;
    if (
      awkFamily.has(name) &&
      (dynamicArgument || /system|\|/.test(argumentText))
    )
      return true;
    if (packageRunners.has(name) && !expandedScripts) return true;
    if (
      dynamicArgument &&
      (argvRunners.has(name) ||
        (name === 'find' && args.some(arg => findExecution.test(arg.text))))
    )
      return true;
    const commandText = head.text + ' ' + argumentText;
    if (
      target.program &&
      mentions(commandText, target.program) &&
      containsStems(commandText, target.stems)
    )
      return true;
  }
  return false;
}

export function bashDenyReach(
  commands: readonly string[],
  patterns: readonly string[],
  expandedScripts = false,
): string | null {
  const scans = commands.map(command => scanShell(command.trim()));
  for (const pattern of patterns) {
    const target = denyTarget(pattern);
    if (scans.some(scan => !scan || reaches(scan, target, 0, expandedScripts)))
      return pattern;
  }
  return null;
}

const shellWord = (word: ShellWord) =>
  word.dynamic
    ? NEUTRAL_VALUE
    : /^[A-Za-z0-9_./:=,+@%-]+$/.test(word.text)
      ? word.text
      : "'" + word.text.replaceAll("'", "'\\''") + "'";

function settable(word: ShellWord, environment: NodeJS.ProcessEnv) {
  const name = assignment.exec(word.raw)?.[1];
  return (
    !!name &&
    !word.dynamic &&
    !influentialVariable.test(name) &&
    !Object.keys(environment).some(
      key => key.toUpperCase() === name.toUpperCase(),
    )
  );
}

function routineArguments(name: string, args: readonly ShellWord[]) {
  const [first, second] = args.map(arg => arg.text);
  if (name === 'find') return !args.some(arg => findActions.test(arg.text));
  if (name !== 'gh') return true;
  if (first === 'api')
    return !args.some(
      arg =>
        arg.dynamic ||
        (arg.text.startsWith('-') && !githubApiFlags.test(arg.text)),
    );
  if (first === 'status' || first === 'search') return true;
  return (
    !!first && !!second && githubGroups.has(first) && githubReads.has(second)
  );
}

export function routineBashCommand(
  command: string,
  environment: NodeJS.ProcessEnv = process.env,
): string | null {
  const scan = scanShell(command.trim());
  if (
    !scan ||
    scan.opaque ||
    scan.heredoc ||
    scan.grouped ||
    scan.substitutions.length ||
    reaches(scan, { program: 'git', stems: ['push'] }, 0, false)
  )
    return null;
  if (scan.commands.some(entry => ['(', ')', ';;'].includes(entry.separator)))
    return null;
  const parts: string[] = [];
  const literals = new Map<string, string>();
  const poisoned = new Set<string>();
  let sequential = true;
  for (const entry of scan.commands) {
    if (entry.separator === '&' || entry.separator === '|&') return null;
    if (entry.words.some(word => !word.dynamic && headers.has(word.text)))
      return null;
    const words = effectiveWords(entry);
    const prefix = entry.words.slice(0, entry.words.length - words.length);
    if (!words.length) {
      if (
        entry.redirects.length ||
        !prefix.every(word => settable(word, environment))
      )
        return null;
      for (const word of prefix) {
        const variable = assignment.exec(word.raw)?.[1] ?? '';
        const literal = word.text.slice(word.text.indexOf('=') + 1);
        if (
          sequential &&
          [';', '\n', ''].includes(entry.separator) &&
          !poisoned.has(variable) &&
          plainAssignment.test(word.raw) &&
          /^[A-Za-z0-9_./:,+@%-]*$/.test(literal)
        )
          literals.set(variable, literal);
        else {
          literals.delete(variable);
          poisoned.add(variable);
        }
      }
      sequential &&= [';', '\n', ''].includes(entry.separator);
      continue;
    }
    if (prefix.some(word => assignment.test(word.raw))) return null;
    const [head, ...args] = words as [ShellWord, ...ShellWord[]];
    if (head.dynamic || head.tilde || /[\\/]/.test(head.text)) return null;
    const name = commandName(head.text);
    const resolved = args.map(arg => {
      if (!arg.dynamic) return arg;
      const variable = simpleVariable.exec(arg.raw)?.slice(1).find(Boolean);
      const value =
        variable === undefined || poisoned.has(variable)
          ? undefined
          : literals.get(variable);
      return value === undefined
        ? arg
        : { ...arg, text: value, dynamic: false };
    });
    if (
      !routinePrograms.has(name) ||
      !routineArguments(name, resolved) ||
      resolved.some(arg => arg.tilde) ||
      (resolved.some(arg => arg.dynamic) && !pathlessPrograms.has(name)) ||
      (name === 'printf' && resolved.some(arg => /^-[A-Za-z]*v/.test(arg.text)))
    )
      return null;
    sequential &&= [';', '\n', ''].includes(entry.separator);
    const kept = entry.redirects.filter(
      redirect => redirect.target && redirect.target.text !== '/dev/null',
    );
    if (
      kept.some(
        redirect =>
          redirect.target!.dynamic ||
          redirect.target!.tilde ||
          !['>', '>>', '<'].includes(redirect.operator),
      )
    )
      return null;
    parts.push(
      [
        ...[head, ...resolved].map(shellWord),
        ...kept.flatMap(redirect => [
          redirect.operator,
          shellWord(redirect.target!),
        ]),
      ].join(' '),
      entry.separator === '\n' || entry.separator === ''
        ? ';'
        : entry.separator,
    );
  }
  while (
    parts.length &&
    [';', '&&', '||', '|', ';;', '(', ')'].includes(parts.at(-1)!)
  )
    parts.pop();
  if (parts.some(part => ['(', ')', ';;'].includes(part))) return null;
  return parts.length ? parts.join(' ') : null;
}
