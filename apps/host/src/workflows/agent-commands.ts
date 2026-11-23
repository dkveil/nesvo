import { commandName, commandPrefixWords } from '@nesvo/contracts';

export type CommandVerdict =
  | { allowed: true; prefix: string }
  | { allowed: false; reason: string };

export type CommandRules = { decide: (line: string) => CommandVerdict };

const OPERATORS = new Set([';', '&', '|', '<', '>', '(', ')', '{', '}']);
const EXPANSIONS = new Set(['$', '`', '*', '?', '[', ']', '!']);
const SHELL_WRAPPERS = new Set([
  'bash',
  'sh',
  'zsh',
  'dash',
  'cmd',
  'powershell',
  'pwsh',
]);
const SCRIPT_FLAGS = new Set(['-c', '-lc', '-command', '/c']);

export function parseSimpleCommand(line: string): string[] | null {
  const words: string[] = [];
  let current = '';
  let open = false;
  const flush = () => {
    if (open) words.push(current);
    current = '';
    open = false;
  };
  for (let index = 0; index < line.length; index++) {
    const char = line[index]!;
    if (char === ' ' || char === '\t') {
      flush();
      continue;
    }
    if (char === '\r' || char === '\n' || OPERATORS.has(char)) return null;
    if (EXPANSIONS.has(char)) return null;
    if (!open && (char === '~' || char === '#')) return null;
    open = true;
    if (char === "'") {
      const end = line.indexOf("'", index + 1);
      if (end < 0) return null;
      current += line.slice(index + 1, end);
      index = end;
    } else if (char === '"') {
      let closed = false;
      for (index++; index < line.length; index++) {
        const inner = line[index]!;
        if (inner === '"') {
          closed = true;
          break;
        }
        if (inner === '$' || inner === '`') return null;
        if (inner === '\\' && /["\\$`]/.test(line[index + 1] ?? ''))
          current += line[++index];
        else current += inner;
      }
      if (!closed) return null;
    } else if (char === '\\') {
      if (index + 1 >= line.length) return null;
      current += line[++index];
    } else current += char;
  }
  flush();
  if (!words.length || /^[A-Za-z_][A-Za-z0-9_]*=/.test(words[0]!)) return null;
  return words;
}

const startsWith = (argv: readonly string[], prefix: readonly string[]) =>
  prefix.length <= argv.length &&
  prefix.every((word, index) =>
    index === 0
      ? commandName(word) === commandName(argv[0]!)
      : word === argv[index],
  );

const wrappedScript = (argv: readonly string[]) =>
  argv.length === 3 &&
  SHELL_WRAPPERS.has(
    argv[0]!
      .replace(/^.*[\\/]/, '')
      .toLowerCase()
      .replace(/\.exe$/, ''),
  ) &&
  SCRIPT_FLAGS.has(argv[1]!.toLowerCase())
    ? argv[2]!
    : null;

export function commandRules(
  prefixes: readonly string[],
  step: string,
): CommandRules {
  const approved = prefixes.map(prefix => ({
    prefix,
    words: commandPrefixWords(prefix),
  }));
  const match = (argv: readonly string[]) =>
    approved.find(entry => startsWith(argv, entry.words))?.prefix;
  const listed = prefixes.map(prefix => `"${prefix}"`).join(', ');
  return {
    decide: line => {
      const argv = parseSimpleCommand(line.trim());
      const direct = argv && match(argv);
      if (direct) return { allowed: true, prefix: direct };
      const script = argv && wrappedScript(argv);
      const inner = script ? parseSimpleCommand(script.trim()) : null;
      const wrapped = inner && match(inner);
      if (wrapped) return { allowed: true, prefix: wrapped };
      if (!argv || (script && !inner))
        return {
          allowed: false,
          reason: `Step "${step}" runs single commands that start with an approved prefix. This call uses shell operators, redirection, expansion or a subshell. Add a prefix that names the shell, such as "bash -c", to commands in the step file to allow it. Approved prefixes: ${listed}.`,
        };
      return {
        allowed: false,
        reason: `"${(inner ?? argv).slice(0, 4).join(' ')}" is not covered by commands in step "${step}". Add its prefix to commands in the step file to allow it. Approved prefixes: ${listed}.`,
      };
    },
  };
}
